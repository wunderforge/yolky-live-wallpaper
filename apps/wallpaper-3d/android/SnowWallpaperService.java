package org.wunderforge.yolky.snowpreview;

import android.app.Presentation;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.os.Handler;
import android.os.Looper;
import android.service.wallpaper.WallpaperService;
import android.util.Log;
import android.view.MotionEvent;
import android.view.SurfaceHolder;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebView;
import java.io.IOException;
import java.io.InputStream;

/** The picker preview and the installed wallpaper have independent engines and surfaces. */
public final class SnowWallpaperService extends WallpaperService {
    private static final String TAG = "YolkySnowEngine";

    @Override public Engine onCreateEngine() {
        return new SnowEngine();
    }

    private final class SnowEngine extends Engine {
        private final Handler main = new Handler(Looper.getMainLooper());
        private SurfaceHolder holder;
        private int width, height, rendererWidth, rendererHeight;
        // A lock/unlock transition can replace just the Surface, not the engine.
        // Hold at most one detached, paused renderer, and only for a short handoff.
        private static final int SURFACE_GRACE_MS = 1500;
        private boolean visible, connected, posterOnly, retriedRenderer;
        private final Runnable expireDetached = () -> { if (!connected) releaseRenderer(); };
        private VirtualDisplay display;
        private Presentation window;
        private WebView web;

        @Override public void onCreate(SurfaceHolder surface) {
            super.onCreate(surface);
            setTouchEventsEnabled(true);
            setOffsetNotificationsEnabled(false);
        }

        @Override public void onSurfaceCreated(SurfaceHolder surface) {
            super.onSurfaceCreated(surface);
            holder = surface;
            posterOnly = retriedRenderer = false;
        }

        @Override public void onSurfaceChanged(SurfaceHolder surface, int format, int w, int h) {
            super.onSurfaceChanged(surface, format, w, h);
            if (display != null && (w != rendererWidth || h != rendererHeight || holder != surface))
                releaseRenderer();
            holder = surface;
            width = w;
            height = h;
            update();
        }

        @Override public void onSurfaceRedrawNeeded(SurfaceHolder surface) {
            super.onSurfaceRedrawNeeded(surface);
            update();
            if (web != null && connected) web.invalidate();
        }

        @Override public void onVisibilityChanged(boolean nowVisible) {
            super.onVisibilityChanged(nowVisible);
            visible = nowVisible;
            update();
        }

        private boolean validSurface() {
            return holder != null && width > 0 && height > 0 && holder.getSurface().isValid();
        }

        private void update() {
            if (!visible || !validSurface()) {
                pauseRenderer();
                return;
            }
            if (posterOnly) {
                drawPoster();
                return;
            }
            try {
                if (display == null) createRenderer();
                else if (!connected) {
                    main.removeCallbacks(expireDetached);
                    display.setSurface(holder.getSurface());
                    web.setVisibility(View.VISIBLE);
                    web.onResume();
                    web.invalidate();
                    connected = true;
                }
            } catch (RuntimeException | LinkageError failure) {
                fallback(failure);
            }
        }

        private void pauseRenderer() {
            if (!connected) return;
            connected = false;
            try {
                // Per-view only: pauseTimers() would freeze the picker or the other engine.
                web.setVisibility(View.INVISIBLE);
                web.onPause();
                display.setSurface(null);
            } catch (RuntimeException | LinkageError failure) {
                Log.w(TAG, "Discarding detached renderer", failure);
                releaseRenderer();
            }
        }

        private void createRenderer() {
            // A detached WebView.draw(Canvas) cannot present a WebGL canvas. Instead give
            // WebView a hardware window; Android composites it directly into our Surface.
            // This private display only draws our own app, never captures another screen.
            DisplayManager manager = getSystemService(DisplayManager.class);
            int density = getResources().getDisplayMetrics().densityDpi;
            display = manager.createVirtualDisplay("Yolky Snow", width, height, density,
                holder.getSurface(), DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY
                    | DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION);
            if (display == null || display.getDisplay() == null)
                throw new IllegalStateException("No private wallpaper display");
            rendererWidth = width;
            rendererHeight = height;
            final Presentation current = new Presentation(SnowWallpaperService.this,
                display.getDisplay(), android.R.style.Theme_Material_NoActionBar_Fullscreen);
            window = current;
            current.setCancelable(false);
            Window win = current.getWindow();
            win.addFlags(WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED
                       | WindowManager.LayoutParams.FLAG_FULLSCREEN);
            win.clearFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND);
            win.setWindowAnimations(0);
            web = SnowWebView.create(current.getContext(),true,!isPreview(),this::rendererExited);
            current.setContentView(web, new ViewGroup.LayoutParams(-1, -1));
            current.setOnDismissListener(dialog -> {
                if (current != window) return;
                if (!connected || !visible || !validSurface()) releaseRenderer();
                else fallback(new IllegalStateException("Display closed"));
            });
            current.show();
            win.setLayout(-1, -1);
            connected = true;
            Log.i(TAG, "WebGL surface " + width + "x" + height + ", preview=" + isPreview());
        }

        @Override public void onTouchEvent(MotionEvent input) {
            if (!visible || !connected || web == null || !web.isAttachedToWindow()) return;
            // Surface, private display and WebView all use the same physical pixel space.
            MotionEvent event = MotionEvent.obtain(input);
            try { web.dispatchTouchEvent(event); }
            finally { event.recycle(); }
        }

        private void rendererExited(WebView dead) {
            if (dead != web) return; // late callback from a replaced display
            if (retriedRenderer && validSurface()) {
                fallback(new IllegalStateException("Repeated WebView renderer exit"));
                return;
            }
            retriedRenderer = true;
            Log.w(TAG, "WebView renderer exited; rebuilding once when visible");
            releaseRenderer();
            // Let the process-gone callback finish before a replacement loads the page.
            if (visible && validSurface()) main.post(this::update);
        }

        private void fallback(Throwable failure) {
            Log.e(TAG, "Live 3D surface unavailable; displaying the still fallback", failure);
            releaseRenderer();
            // Never mix a CPU Canvas producer with an attached VirtualDisplay. Once the
            // holder has been locked for the poster, retry GL only on a fresh Surface.
            posterOnly = true;
            main.postDelayed(() -> { if (posterOnly && visible) drawPoster(); }, 150);
        }

        private void drawPoster() {
            if (!validSurface()) return;
            try (InputStream source = getAssets().open("alpine-fallback.jpg")) {
                Bitmap frame = BitmapFactory.decodeStream(source);
                if (frame == null) throw new IOException("Invalid snow poster");
                Canvas c = holder.lockCanvas();
                if (c == null) return;
                try {
                    float scale = Math.max((float)c.getWidth() / frame.getWidth(),
                                           (float)c.getHeight() / frame.getHeight());
                    float x = (c.getWidth() - scale * frame.getWidth()) / 2f;
                    float y = (c.getHeight() - scale * frame.getHeight()) / 2f;
                    c.drawBitmap(frame, null, new RectF(x, y, c.getWidth()-x, c.getHeight()-y),
                                 new Paint(Paint.FILTER_BITMAP_FLAG));
                } finally { holder.unlockCanvasAndPost(c); }
            } catch (IOException | RuntimeException e) {
                Log.e(TAG, "Cannot show the fallback frame", e);
            }
        }

        private void releaseRenderer() {
            main.removeCallbacksAndMessages(null);
            connected = false;
            final Presentation old = window;
            window = null;
            if (web != null) {
                if (web.getParent() instanceof ViewGroup)
                    ((ViewGroup)web.getParent()).removeView(web);
                web.destroy();
                web = null;
            }
            if (old != null) old.dismiss();
            if (display != null) {
                display.release();
                display = null;
            }
        }

        @Override public void onSurfaceDestroyed(SurfaceHolder surface) {
            holder = null;
            width = height = 0;
            pauseRenderer();
            if (display != null && !isPreview()) {
                main.removeCallbacks(expireDetached);
                main.postDelayed(expireDetached, SURFACE_GRACE_MS);
            } else releaseRenderer();
            super.onSurfaceDestroyed(surface);
        }

        @Override public void onDestroy() {
            holder = null;
            visible = false;
            releaseRenderer();
            super.onDestroy();
        }
    }
}

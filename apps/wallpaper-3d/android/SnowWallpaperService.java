package org.wunderforge.yolky.snowpreview;

import android.app.Presentation;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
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
import java.util.HashSet;

/** The picker preview and the installed wallpaper have independent engines and surfaces. */
public final class SnowWallpaperService extends WallpaperService {
    private static final String TAG = "YolkySnowEngine";
    // One generation shared by overlapping lock/home engines. No disk writes
    // on suspend. A fresh process cannot know about missed sleep broadcasts,
    // so it conservatively starts at home, just like a fresh installation.
    static final long SESSION = System.currentTimeMillis();
    private static long cycle = 1;
    static long currentCycle() { return cycle; }
    private final HashSet<SnowEngine> applied = new HashSet<>();
    private boolean asleep, sampledOff;
    private final BroadcastReceiver power = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            if (Intent.ACTION_SCREEN_OFF.equals(intent.getAction())) {
                if (!sampledOff) setAsleep(true);
                sampledOff = false;
            } else if (Intent.ACTION_SCREEN_ON.equals(intent.getAction())) {
                sampledOff = false;
                setAsleep(false);
            }
        }
    };

    @Override public void onCreate() {
        super.onCreate();
        cycle++; // A re-created service may have missed power broadcasts as well.
        // Both actions are system-protected. A keyguard or visibility change
        // alone does not mean that the display went to sleep.
        IntentFilter filter = new IntentFilter(Intent.ACTION_SCREEN_OFF);
        filter.addAction(Intent.ACTION_SCREEN_ON);
        registerReceiver(power, filter);
        samplePower();
    }

    @Override public void onDestroy() {
        unregisterReceiver(power);
        applied.clear();
        super.onDestroy();
    }

    private void samplePower() {
        boolean off = !getSystemService(PowerManager.class).isInteractive();
        // Visibility can arrive ahead of the corresponding broadcast.
        if (off && !asleep) sampledOff = true;
        setAsleep(off);
    }

    private void setAsleep(boolean next) {
        if (asleep == next) return;
        asleep = next;
        if (next) cycle++;
        for (SnowEngine engine : applied) engine.powerChanged(next);
    }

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
        private long acceptDownSince;
        private boolean touching;

        @Override public void onCreate(SurfaceHolder surface) {
            super.onCreate(surface);
            if (!isPreview()) applied.add(this);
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
            if (!isPreview()) samplePower();
            update();
        }

        private void powerChanged(boolean off) {
            touching = false;
            acceptDownSince = SystemClock.uptimeMillis();
            // Prepare the next frame during sleep, not after exposing the
            // old orbit on wake. A second delivery after resume is idempotent.
            if (off && web != null) SnowWebView.syncCycle(web);
            update();
        }

        private boolean validSurface() {
            return holder != null && width > 0 && height > 0 && holder.getSurface().isValid();
        }

        private void update() {
            if (!visible || !validSurface() || (asleep && !isPreview())) {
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
                    // Do not expose the blank Presentation behind an invisible
                    // WebView. Restore the view before reattaching its output.
                    web.setVisibility(View.VISIBLE);
                    web.onResume();
                    if (!isPreview()) SnowWebView.syncCycle(web);
                    web.invalidate();
                    display.setSurface(holder.getSurface());
                    connected = true;
                }
            } catch (RuntimeException | LinkageError failure) {
                fallback(failure);
            }
        }

        private void pauseRenderer() {
            touching = false;
            if (!connected) return;
            connected = false;
            try {
                // Per-view only: pauseTimers() would freeze the picker or the other engine.
                // Detach BEFORE hiding, or Android can cache the window's grey
                // background as the last wallpaper frame until the next draw.
                display.setSurface(null);
                web.setVisibility(View.INVISIBLE);
                web.onPause();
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
            int action = input.getActionMasked();
            if (input.getDownTime() < acceptDownSince) return;
            if (action == MotionEvent.ACTION_DOWN) touching = true;
            if (!touching) return;
            if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) touching = false;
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
            touching = false;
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
            applied.remove(this);
            holder = null;
            visible = false;
            releaseRenderer();
            super.onDestroy();
        }
    }
}

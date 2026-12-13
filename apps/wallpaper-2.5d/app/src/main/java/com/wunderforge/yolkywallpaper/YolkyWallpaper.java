package com.wunderforge.yolkywallpaper;

import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.hardware.display.DisplayManager;
import android.graphics.Canvas;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.service.wallpaper.WallpaperService;
import android.util.Log;
import android.view.Display;
import android.view.MotionEvent;
import android.view.SurfaceHolder;
import android.view.ViewConfiguration;
import android.view.WindowManager;
import java.io.IOException;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;

public final class YolkyWallpaper extends WallpaperService {
    private final Handler main = new Handler(Looper.getMainLooper());
    private CompletableFuture<Artwork> sharedArt;

    // Engines are main-thread confined. Preview and applied wallpaper share immutable bitmaps.
    private CompletableFuture<Artwork> artwork() {
        if (sharedArt == null) {
            sharedArt = CompletableFuture.supplyAsync(() -> {
                try {
                    return new Artwork(getAssets());
                } catch (IOException e) {
                    throw new CompletionException(e);
                }
            });
        }
        return sharedArt;
    }

    @Override public Engine onCreateEngine() { return new ForestEngine(); }

    private final class ForestEngine extends Engine implements SensorEventListener, DisplayManager.DisplayListener {
        private static final long FRAME_MS = 40; // 25 fps
        private final Runnable frame = this::draw;
        private final Tilt tilt = new Tilt();
        private final Scene.Tap tap = new Scene.Tap();
        private final float[] matrix = new float[9];
        private Display display;
        private DisplayManager displays;
        private SensorManager sensors;
        private Renderer renderer;
        private int rotation, slop;
        private boolean visible, surfaceReady, running, destroyed, requested;

        @Override public void onCreate(SurfaceHolder holder) {
            super.onCreate(holder);
            Context context = Build.VERSION.SDK_INT >= 29 ? getDisplayContext() : YolkyWallpaper.this;
            display = Build.VERSION.SDK_INT >= 30 ? context.getDisplay()
                    : context.getSystemService(WindowManager.class).getDefaultDisplay();
            displays = context.getSystemService(DisplayManager.class);
            sensors = context.getSystemService(SensorManager.class);
            slop = ViewConfiguration.get(context).getScaledTouchSlop();
            setOffsetNotificationsEnabled(false);
            setTouchEventsEnabled(true);
        }

        @Override public void onVisibilityChanged(boolean value) {
            visible = value;
            update();
        }

        @Override public void onSurfaceChanged(SurfaceHolder holder, int format, int width, int height) {
            super.onSurfaceChanged(holder, format, width, height);
            surfaceReady = width > 0 && height > 0;
            calibrate();
            update();
        }

        @Override public void onSurfaceDestroyed(SurfaceHolder holder) {
            surfaceReady = false;
            update();
            super.onSurfaceDestroyed(holder);
        }

        @Override public void onDestroy() {
            destroyed = true;
            update();
            renderer = null;
            super.onDestroy();
        }

        private void update() {
            boolean wanted = visible && surfaceReady && !destroyed;
            if (wanted && renderer == null && !requested) {
                requested = true;
                artwork().whenCompleteAsync((art, error) -> {
                    if (destroyed) return;
                    if (error != null) {
                        Log.e("Yolky", "Artwork load failed", error);
                        return;
                    }
                    renderer = new Renderer(art);
                    update();
                }, main::post);
            }
            boolean start = wanted && renderer != null;
            if (running == start) return;
            running = start;
            if (running) {
                calibrate();
                boolean motion = android.animation.ValueAnimator.areAnimatorsEnabled();
                renderer.resume(SystemClock.uptimeMillis(), !motion);
                displays.registerDisplayListener(this, main);
                if (motion) registerTilt();
                main.post(frame);
            } else {
                main.removeCallbacks(frame);
                sensors.unregisterListener(this);
                displays.unregisterDisplayListener(this);
                tap.candidate = false;
            }
        }

        private void registerTilt() {
            Sensor vector = sensors.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
            if (vector != null && sensors.registerListener(this, vector, SensorManager.SENSOR_DELAY_GAME, main)) return;
            Sensor accel = sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
            if (accel != null) sensors.registerListener(this, accel, SensorManager.SENSOR_DELAY_GAME, main);
        }

        private void calibrate() {
            rotation = display.getRotation();
            tilt.reset();
            tap.candidate = false;
            if (renderer != null) renderer.center();
        }

        @Override public void onDisplayChanged(int id) {
            if (running && id == display.getDisplayId() && rotation != display.getRotation()) calibrate();
        }
        @Override public void onDisplayAdded(int id) {}
        @Override public void onDisplayRemoved(int id) {}

        @Override public void onSensorChanged(SensorEvent event) {
            if (!running) return;
            if (event.sensor.getType() == Sensor.TYPE_ROTATION_VECTOR) {
                SensorManager.getRotationMatrixFromVector(matrix, event.values);
                tilt.rotation(matrix, rotation);
            } else {
                tilt.gravity(event.values[0], event.values[1], event.values[2], rotation);
            }
        }
        @Override public void onAccuracyChanged(Sensor sensor, int accuracy) {}

        private void draw() {
            if (!running) return;
            long now = SystemClock.uptimeMillis();
            SurfaceHolder holder = getSurfaceHolder();
            if (holder.getSurface().isValid()) {
                Canvas canvas = null;
                try {
                    canvas = holder.lockHardwareCanvas();
                    if (canvas != null) renderer.draw(canvas, now, tilt.x, tilt.y);
                } finally {
                    if (canvas != null) holder.unlockCanvasAndPost(canvas);
                }
            }
            main.postAtTime(frame, now + FRAME_MS);
        }

        @Override public void onTouchEvent(MotionEvent event) {
            if (!running) return;
            float x = event.getX(), y = event.getY();
            switch (event.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    tap.down(x, y, event.getEventTime(), renderer.scene);
                    break;
                case MotionEvent.ACTION_MOVE:
                case MotionEvent.ACTION_UP:
                    if (!tap.candidate) break;
                    for (int i = 0; i < event.getHistorySize(); i++) {
                        tap.move(event.getHistoricalX(i), event.getHistoricalY(i), slop);
                    }
                    tap.move(x, y, slop);
                    if (event.getActionMasked() == MotionEvent.ACTION_UP &&
                            tap.up(x, y, event.getEventTime(), slop, renderer.scene)) {
                        renderer.react(SystemClock.uptimeMillis());
                    }
                    break;
                default:
                    tap.candidate = false;
            }
        }
    }
}

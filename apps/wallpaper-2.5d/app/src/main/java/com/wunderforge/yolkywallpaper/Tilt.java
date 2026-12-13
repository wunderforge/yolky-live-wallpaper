package com.wunderforge.yolkywallpaper;

/** x/y are normalized v2 targets. A relative 24-degree turn reaches full travel. */
final class Tilt {
    float x, y;
    private boolean calibrated;
    private final float[] baseline = new float[9];
    private float basePitch, baseRoll;

    void reset() {
        calibrated = false;
        x = y = 0;
    }

    void rotation(float[] matrix, int displayRotation) {
        if (!calibrated) {
            System.arraycopy(matrix, 0, baseline, 0, 9);
            calibrated = true;
            return;
        }
        // Express the current screen normal in the baseline device frame.
        float nx = dotNormal(matrix, 0), ny = dotNormal(matrix, 1), nz = dotNormal(matrix, 2);
        angles(horizontal(nx, ny, displayRotation), -vertical(nx, ny, displayRotation), nz);
    }

    private float dotNormal(float[] m, int column) {
        return baseline[column] * m[2] + baseline[3 + column] * m[5]
                + baseline[6 + column] * m[8];
    }

    void gravity(float gx, float gy, float gz, int displayRotation) {
        if (gx * gx + gy * gy + gz * gz < 1) return;
        float right = horizontal(gx, gy, displayRotation);
        float up = vertical(gx, gy, displayRotation);
        float pitch = degrees(up, gz);
        float roll = degrees(-right, Math.hypot(up, gz));
        if (!calibrated) {
            basePitch = pitch;
            baseRoll = roll;
            calibrated = true;
            return;
        }
        x = Scene.limit((roll - baseRoll) / 24);
        float delta = pitch - basePitch;
        if (delta > 180) delta -= 360;
        if (delta < -180) delta += 360;
        y = Scene.limit(delta / 24);
    }

    private void angles(float right, float down, float forward) {
        x = Scene.limit(degrees(right, forward) / 24);
        y = Scene.limit(degrees(down, forward) / 24);
    }

    private static float degrees(float a, double b) {
        return (float) Math.toDegrees(Math.atan2(a, b));
    }

    // Surface.ROTATION_0, 90, 180, 270 have consecutive values 0..3.
    private static float horizontal(float x, float y, int rotation) {
        switch (rotation) {
            case 1: return -y;
            case 2: return -x;
            case 3: return y;
            default: return x;
        }
    }

    private static float vertical(float x, float y, int rotation) {
        switch (rotation) {
            case 1: return x;
            case 2: return -y;
            case 3: return -x;
            default: return y;
        }
    }
}

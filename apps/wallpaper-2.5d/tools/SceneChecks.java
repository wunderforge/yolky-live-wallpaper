package com.wunderforge.yolkywallpaper;

/** Runs the production geometry, tap gate and sensor math on a host JVM. */
public final class SceneChecks {
    private static void near(float actual, float expected) {
        if (Math.abs(actual - expected) > .001f || !Float.isFinite(actual))
            throw new AssertionError(actual + " != " + expected);
    }

    private static void check(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
    }

    private static void viewport(int width, int height, float logicalHeight) {
        Scene s = new Scene(1152, 2048, 1530, 1677, 1530, 1350);
        s.resize(width, height);
        near(s.height, logicalHeight);
        near(s.unit, width / 675f);
        near(s.margin, 0);
        s.pose(0, 0);
        float bx = s.far.x, by = s.far.y, tx = s.trees.x, fy = s.grass.y;
        float fx = s.grass.x;
        float shadowX = s.dogX + Scene.SHADOW_X * s.dogScale;
        float shadowY = s.dogY + Scene.SHADOW_Y * s.dogScale;
        near(s.dogScale, .59f);
        near(s.dogX, -246);
        near(s.dogY + 1096 * s.dogScale, .875f * logicalHeight);
        near(s.trees.width, 718.875f);
        near(s.grass.width, 745.875f);
        near(s.trees.y, -16);
        near(s.grass.y + s.grass.height, logicalHeight + 8);
        for (int x = -1; x <= 1; x++) {
            for (int y = -1; y <= 1; y++) {
                s.pose(x, y);
                near(s.far.x, bx);
                near(s.far.y, by);
                near(s.farDx, -18 * x);
                near(s.farDy, -10 * y);
                near(s.trees.x - tx, -8 * x);
                near(s.trees.y + 16, -4.5f * y);
                near(s.grass.x, fx);
                near(s.grass.y, fy);
                near(s.dogScale, .59f);
                near(s.dogX + 1100 * s.dogScale, -246 + 1100 * .59f);
                near(s.dogY + 1096 * s.dogScale, logicalHeight * .875f);
                near(s.dogX + Scene.SHADOW_X * s.dogScale - s.grass.x, shadowX - fx);
                near(s.dogY + Scene.SHADOW_Y * s.dogScale - s.grass.y, shadowY - fy);
                check(shadowY - 252 * .14f * s.dogScale > s.groundLine, "shadow crosses moving terrain");
                float span = s.skyLine - s.groundLine;
                near(span * s.groundShear, s.farDx);
                near(s.groundLine + span * s.groundScaleY, s.skyLine + s.farDy);
                check(s.groundScaleY > 0, "inverted terrain strip");
                // The affine middle strip lies between its top and bottom bounds.
                check(s.far.x + s.farDx <= -1 && s.far.x + s.far.width + s.farDx >= 676,
                        "moving sky side seam");
                check(s.far.y + s.farDy <= -1, "moving sky top seam");
                for (Scene.Plane plane : new Scene.Plane[]{s.far, s.trees, s.grass})
                    check(plane.x <= 0 && plane.x + plane.width >= 675, "side seam");
                check(s.far.y <= 0 && s.far.y + s.far.height >= logicalHeight, "backdrop seam");
                check(s.grass.y + s.grass.height >= logicalHeight && s.trees.y <= 0, "edge seam");
                float left = (s.dogX + 730 * s.dogScale) * s.unit;
                float right = (s.dogX + 1490 * s.dogScale) * s.unit;
                float top = (s.dogY + 110 * s.dogScale) * s.unit;
                float bottom = (s.dogY + 1100 * s.dogScale) * s.unit;
                check(s.dogAt(left + 1, top + 1) && s.dogAt(right - 1, bottom - 1), "inside dog");
                check(!s.dogAt(left - 1, top + 1) && !s.dogAt(right + 1, bottom - 1), "outside sides");
                check(!s.dogAt(left + 1, top - 1) && !s.dogAt(right - 1, bottom + 1), "outside ends");
                check(top > 0 && bottom < height, "dog vertically clipped");
            }
        }
        s.pose(0, 0);
        float x = (s.dogX + 1000 * s.dogScale) * s.unit;
        float y = (s.dogY + 550 * s.dogScale) * s.unit;
        Scene.Tap tap = new Scene.Tap();
        tap.down(x, y, 10, s);
        check(tap.up(x + 2, y, 45, 8, s), "short tap");
        tap.down(x, y, 10, s);
        tap.move(x + 9, y, 8);
        check(!tap.up(x, y, 45, 8, s), "swipe returning to origin");
        tap.down(x, y, 10, s);
        check(!tap.up(x, y, 710, 8, s), "long press");
        tap.down(0, 0, 10, s);
        check(!tap.up(0, 0, 20, 8, s), "background tap");
        System.out.printf("Viewport %dx%d (675x%.0f): coverage, grounded feet/shadow/grass, nine tilt positions and taps OK%n",
                width, height, logicalHeight);
    }

    private static void tilt() {
        Tilt tilt = new Tilt();
        float[] neutral = {1,0,0, 0,1,0, 0,0,1};
        float sn = (float) Math.sin(Math.toRadians(12)), cs = (float) Math.cos(Math.toRadians(12));
        float[] turn = {cs,0,sn, 0,1,0, -sn,0,cs};
        for (int r = 0; r < 4; r++) {
            tilt.reset();
            tilt.rotation(neutral, r);
            near(tilt.x, 0); near(tilt.y, 0);
            tilt.rotation(turn, r);
            near(tilt.x, new float[]{.5f, 0, -.5f, 0}[r]);
            near(tilt.y, new float[]{0, -.5f, 0, .5f}[r]);
        }
        tilt.reset();
        tilt.rotation(turn, 0);
        tilt.rotation(turn, 0);
        near(tilt.x, 0); near(tilt.y, 0);
        tilt.reset();
        tilt.gravity(0, 0, 9.81f, 0);
        tilt.gravity(-9.81f, 0, 0, 0);
        near(tilt.x, 1);
        tilt.reset();
        tilt.gravity(0, .1f, -9.81f, 0);
        tilt.gravity(0, -.1f, -9.81f, 0);
        check(Math.abs(tilt.y) < .06f, "accelerometer wrap");
        near(Scene.smoothing(.04f), .1647298f);
        near(Scene.smoothing(3), Scene.smoothing(.05f));
        System.out.println("Relative baseline, rotation, clipping, angle wrap and low-pass OK");
    }

    public static void main(String[] args) {
        viewport(1080, 1920, 1200);
        viewport(1080, 2400, 1500);
        tilt();
    }
}

package com.wunderforge.yolkywallpaper;

/** The v2 canvas uses width 675 and derives its logical height from the viewport. */
final class Scene {
    static final float WIDTH = 675f;
    // Camera displacement relative to the plane containing the paws and grass.
    static final float FAR_X = -18f, FAR_Y = -10f;
    static final float TREE_X = -8f, TREE_Y = -4.5f;
    static final float SHADOW_X = 1100, SHADOW_Y = 1081;
    float farDx, farDy, skyLine, groundLine, groundShear, groundScaleY;
    float unit, height, margin, dogX, dogY, dogScale;

    final Plane far, trees, grass;

    Scene(int backgroundW, int backgroundH, int treeW, int treeH, int grassW, int grassH) {
        far = new Plane(backgroundW, backgroundH);
        trees = new Plane(treeW, treeH);
        grass = new Plane(grassW, grassH);
    }

    static final class Plane {
        final int originalWidth, originalHeight;
        float x, y, width, height;
        Plane(int w, int h) { originalWidth = w; originalHeight = h; }

        void place(float w, float dx, float top) {
            width = w;
            height = w * originalHeight / originalWidth;
            x = (WIDTH - w) / 2 + dx;
            y = top;
        }
    }

    void resize(int widthPx, int heightPx) {
        float stage = widthPx > heightPx ? heightPx * 9f / 16f : widthPx;
        margin = (widthPx - stage) / 2f;
        unit = stage / WIDTH;
        height = heightPx / unit;
    }

    float coverScale(int w, int h) {
        return 1.075f * Math.max(WIDTH / w, height / h);
    }

    void pose(float px, float py) {
        float z = coverScale(far.originalWidth, far.originalHeight);
        far.place(far.originalWidth * z, 0, (height - far.originalHeight * z) / 2);
        farDx = px * FAR_X;
        farDy = py * FAR_Y;
        // The backdrop also contains the clearing. Blend its camera travel to zero
        // before the shadow using an affine strip between two registered scanlines.
        skyLine = height * .45f;
        groundLine = height * .73f;
        float span = groundLine - skyLine;
        groundShear = -farDx / span;
        groundScaleY = 1 - farDy / span;
        trees.place(WIDTH * 1.065f, px * TREE_X, -16 + py * TREE_Y);
        grass.place(WIDTH * 1.105f, 0, 0);
        grass.y = height - grass.height + 8;
        dogScale = .59f;
        dogX = -246;
        dogY = height * .875f - 1096 * dogScale;
    }

    boolean dogAt(float screenX, float screenY) {
        if (unit <= 0 || dogScale <= 0) return false;
        float x = ((screenX - margin) / unit - dogX) / dogScale;
        float y = (screenY / unit - dogY) / dogScale;
        return x >= 730 && x <= 1490 && y >= 110 && y <= 1100;
    }

    static float limit(float value) {
        return Math.max(-1f, Math.min(1f, value));
    }

    static float smoothing(float seconds) {
        return (float) -Math.expm1(-4.5 * Math.min(.05f, seconds));
    }

    static final class Tap {
        boolean candidate;
        float downX, downY;
        long since;
        void down(float x, float y, long time, Scene scene) {
            candidate = scene.dogAt(x, y);
            downX = x;
            downY = y;
            since = time;
        }
        void move(float x, float y, float slop) {
            float dx = x - downX, dy = y - downY;
            if (dx * dx + dy * dy >= slop * slop) candidate = false;
        }
        boolean up(float x, float y, long time, float slop, Scene scene) {
            move(x, y, slop);
            boolean hit = candidate && time - since < 700 && scene.dogAt(x, y);
            candidate = false;
            return hit;
        }
    }
}

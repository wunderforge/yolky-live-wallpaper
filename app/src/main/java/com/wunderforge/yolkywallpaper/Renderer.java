package com.wunderforge.yolkywallpaper;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import java.util.Random;

final class Renderer {
    final Scene scene;
    private final Artwork art;
    private final Paint image = new Paint(Paint.FILTER_BITMAP_FLAG);
    private final Paint shadow = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF dest = new RectF();
    private final Random random = new Random();
    private long start, previous, nextBlink, blinkUntil, reactUntil;
    private float px, py;
    private boolean reduceMotion;

    Renderer(Artwork artwork) {
        art = artwork;
        scene = new Scene(art.background.getWidth(), art.background.getHeight(), art.trees.getWidth(),
                art.trees.getHeight(), art.grass.getWidth(), art.grass.getHeight());
        shadow.setShader(new RadialGradient(Scene.SHADOW_X, Scene.SHADOW_Y, 252,
                new int[]{0x4d303a1e, 0x4d303a1e, 0x00303a1e},
                new float[]{0f, 4f / 252, 1f}, Shader.TileMode.CLAMP));
    }

    void center() { px = 0; py = 0; }

    void resume(long now, boolean reduceMotion) {
        this.reduceMotion = reduceMotion;
        center();
        start = previous = now;
        nextBlink = now + 2200;
        blinkUntil = reactUntil = 0;
    }

    void react(long now) {
        blinkUntil = now + 180;
        reactUntil = now + 1700;
    }

    void draw(Canvas c, long now, float targetX, float targetY) {
        scene.resize(c.getWidth(), c.getHeight());
        float alpha = Scene.smoothing((now - previous) / 1000f);
        previous = now;
        px += (targetX - px) * alpha;
        py += (targetY - py) * alpha;
        if (now > nextBlink) {
            blinkUntil = Math.max(blinkUntil, now + 160);
            nextBlink = now + 3200 + random.nextInt(2601);
        }
        scene.pose(px, py);
        c.drawColor(0xff26352b);
        c.save();
        c.translate(scene.margin, 0);
        c.scale(scene.unit, scene.unit);
        c.clipRect(0, 0, Scene.WIDTH, scene.height);
        c.drawColor(0xff899675);
        backdrop(c);
        plane(c, art.trees, scene.trees);
        dog(c, now);
        plane(c, art.grass, scene.grass);
        c.restore();
    }

    private void backdrop(Canvas c) {
        if (scene.farDx == 0 && scene.farDy == 0) {
            plane(c, art.background, scene.far);
            return;
        }
        float skyEdge = scene.skyLine + scene.farDy;
        c.save();
        c.clipRect(0, 0, Scene.WIDTH, skyEdge);
        c.translate(scene.farDx, scene.farDy);
        plane(c, art.background, scene.far);
        c.restore();

        c.save();
        c.clipRect(0, skyEdge, Scene.WIDTH, scene.groundLine);
        c.translate(0, scene.groundLine);
        c.scale(1, scene.groundScaleY);
        c.skew(scene.groundShear, 0);
        c.translate(0, -scene.groundLine);
        plane(c, art.background, scene.far);
        c.restore();

        c.save();
        c.clipRect(0, scene.groundLine, Scene.WIDTH, scene.height);
        plane(c, art.background, scene.far);
        c.restore();
    }

    private void plane(Canvas c, Bitmap bitmap, Scene.Plane bounds) {
        dest.set(bounds.x, bounds.y, bounds.x + bounds.width, bounds.y + bounds.height);
        c.drawBitmap(bitmap, null, dest, image);
    }

    private void dog(Canvas c, long now) {
        boolean active = now < reactUntil;
        double t = (now - start) / 1000.0;
        float breath = (float) (.003 * (.5 + .5 * Math.sin(t * 1.9)));
        float tilt = (float) (active ? 1.5 * Math.sin(t * 5) : .3 * Math.sin(t * .8));
        float wag = (float) (Math.sin(t * (active ? 8 : 2.5)) * (active ? 7 : 1.2));
        float ears = (float) ((active ? 2 : .7) * Math.sin(t * 2));
        c.save();
        if (reduceMotion) breath = tilt = wag = ears = 0;
        c.translate(scene.dogX, scene.dogY);
        c.scale(scene.dogScale, scene.dogScale);
        c.save();
        c.scale(1, .14f, Scene.SHADOW_X, Scene.SHADOW_Y);
        c.drawRect(848, 829, 1352, 1333, shadow);
        c.restore();
        rotated(c, art.tail, wag, 1281, 910);
        c.save();
        c.scale(1, 1 + breath, 1050, 1085);
        piece(c, art.torso);
        c.restore();
        c.translate(0, -breath * 130);
        c.rotate(tilt, 980, 655);
        rotated(c, art.left, -ears, 865, 307);
        rotated(c, art.right, ears, 1090, 312);
        piece(c, art.head);
        if (now < blinkUntil) piece(c, art.blink);
        if (reactUntil - now > 500) piece(c, art.mouth);
        c.restore();
    }

    private void rotated(Canvas c, Artwork.Piece part, float degrees, float x, float y) {
        c.save();
        c.rotate(degrees, x, y);
        piece(c, part);
        c.restore();
    }

    private void piece(Canvas c, Artwork.Piece part) {
        c.drawBitmap(part.bitmap, part.x, part.y, image);
    }
}

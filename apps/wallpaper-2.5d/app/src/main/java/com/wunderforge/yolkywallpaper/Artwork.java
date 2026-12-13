package com.wunderforge.yolkywallpaper;

import android.content.res.AssetManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;

final class Artwork {
    final Bitmap background, trees, grass;
    final Piece tail, torso, left, right, head, blink, mouth;

    Artwork(AssetManager assets) throws IOException {
        background = decode(assets, "background");
        trees = decode(assets, "layer-1");
        grass = decode(assets, "layer-2");
        HashMap<String, Piece> rig = new HashMap<>();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                assets.open("registration.txt"), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                String[] parts = line.split(" ");
                rig.put(parts[0], new Piece(decode(assets, parts[0]),
                        Integer.parseInt(parts[1]), Integer.parseInt(parts[2])));
            }
        }
        tail = rig.get("tail");
        torso = rig.get("torso");
        left = rig.get("ear-left");
        right = rig.get("ear-right");
        head = rig.get("head");
        blink = rig.get("blink");
        mouth = rig.get("mouth");
    }

    private static Bitmap decode(AssetManager assets, String name) throws IOException {
        try (InputStream stream = assets.open(name + ".png")) {
            Bitmap bitmap = BitmapFactory.decodeStream(stream);
            if (bitmap == null) throw new IOException("Cannot decode " + name);
            bitmap.setDensity(Bitmap.DENSITY_NONE);
            return bitmap;
        }
    }

    static final class Piece {
        final Bitmap bitmap;
        final int x, y;
        Piece(Bitmap bitmap, int x, int y) {
            this.bitmap = bitmap;
            this.x = x;
            this.y = y;
        }
    }
}

package com.wunderforge.yolkywallpaper;

import android.app.Activity;
import android.app.WallpaperManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.os.Bundle;

public final class PreviewActivity extends Activity {
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        Intent preview = new Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER)
                .putExtra(WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT,
                        new ComponentName(this, YolkyWallpaper.class));
        try {
            startActivity(preview);
        } catch (ActivityNotFoundException missingPreview) {
            try {
                startActivity(new Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER));
            } catch (ActivityNotFoundException missingPicker) {
                android.widget.Toast.makeText(this, "System wallpaper picker unavailable",
                        android.widget.Toast.LENGTH_SHORT).show();
            }
        } finally {
            finish();
        }
    }
}

package org.wunderforge.yolky.snowpreview;

import android.app.Activity;
import android.app.WallpaperManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.PopupMenu;
import android.widget.Toast;
import android.widget.TextView;
import android.graphics.Typeface;

public final class PreviewActivity extends Activity {
    private WebView view;
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        FrameLayout root=new FrameLayout(this);root.setBackgroundColor(0xff080b12);
        view=SnowWebView.create(this);root.addView(view,new FrameLayout.LayoutParams(-1,-1));
        Button set=new Button(this);set.setText(R.string.set_live_wallpaper);set.setAllCaps(false);
        FrameLayout.LayoutParams params=new FrameLayout.LayoutParams(-2,-2,Gravity.BOTTOM|Gravity.CENTER_HORIZONTAL);
        params.bottomMargin=(int)(20*getResources().getDisplayMetrics().density);
        LinearLayout actions=new LinearLayout(this);
        actions.setGravity(Gravity.CENTER);
        Button review=new Button(this);
        review.setText(R.string.review_scene);review.setAllCaps(false);
        actions.addView(review);actions.addView(set);
        LinearLayout panel=new LinearLayout(this);panel.setOrientation(LinearLayout.VERTICAL);
        panel.setGravity(Gravity.CENTER);
        panel.setPadding(dp(6),dp(3),dp(6),dp(4));
        panel.setBackgroundColor(0x99101b27);
        TextView legend=new TextView(this);
        legend.setText(R.string.season_lab);legend.setTextColor(0xffc9e1ea);legend.setTextSize(12);
        panel.addView(legend);
        LinearLayout seasons=new LinearLayout(this);seasons.setGravity(Gravity.CENTER);
        final String[] seasonKeys={"season-live","season-spring","season-summer","season-autumn","season-winter"};
        final int[] seasonTitles={R.string.lab_auto,R.string.lab_spring,R.string.lab_summer,R.string.lab_autumn,R.string.lab_winter};
        final Button[] picks=new Button[seasonKeys.length];
        for(int i=0;i<picks.length;i++){
            final int slot=i;
            Button pick=new Button(this);picks[i]=pick;pick.setAllCaps(false);pick.setText(seasonTitles[i]);
            pick.setMinWidth(0);pick.setMinimumWidth(0);pick.setSingleLine(true);pick.setTextSize(12);pick.setPadding(dp(2),0,dp(2),0);
            seasons.addView(pick,new LinearLayout.LayoutParams(0,dp(46),1f));
            pick.setOnClickListener(v->{highlight(picks,slot);SnowWebView.reviewMoment(view,seasonKeys[slot]);});
        }
        highlight(picks,0);
        panel.addView(seasons,new LinearLayout.LayoutParams(Math.min(dp(316),getResources().getDisplayMetrics().widthPixels-dp(20)),-2));panel.addView(actions);
        root.addView(panel,params);set.setOnClickListener(this::setWallpaper);

        review.setOnClickListener(anchor -> {
            final String[] keys={"friend","ramble","night","pack-den","wolf","wolf-hare","hearth","pounce","owner","chores","visitors","food","water","sleep","trot",""};
            final int[] titles={R.string.review_friend,R.string.review_ramble,R.string.review_night,R.string.review_pack_den,R.string.review_wolf,R.string.review_pack_hunt,R.string.review_hearth,R.string.review_pounce,R.string.review_owner,R.string.review_chores,R.string.review_visitors,R.string.review_food,R.string.review_water,R.string.review_sleep,R.string.review_trot,R.string.review_live};
            PopupMenu menu=new PopupMenu(this,anchor);
            for(int i=0;i<keys.length;i++)menu.getMenu().add(0,i,i,titles[i]);
            final String[] wx={"weather-clear","weather-light","weather-heavy","weather-auto"};
            final int[] wxTitles={R.string.weather_clear,R.string.weather_light,R.string.weather_heavy,R.string.weather_auto};
            android.view.SubMenu weather=menu.getMenu().addSubMenu(0,200,0,R.string.review_weather);
            for(int i=0;i<wx.length;i++)weather.add(0,100+i,i,wxTitles[i]);
            final String[] sky={"sky-now","sky-noon","sky-tonight","sky-other-season","sky-winter-core"};
            final int[] skyTitles={R.string.sky_now,R.string.sky_noon,R.string.sky_tonight,R.string.sky_other_season,R.string.sky_winter_core};
            android.view.SubMenu skies=menu.getMenu().addSubMenu(0,201,0,R.string.review_sky);
            for(int i=0;i<sky.length;i++)skies.add(0,110+i,i,skyTitles[i]);
            final String[] alpine={"alpine-overview","bakery","alpine-walk","shore-visit","forest-bears","traveller-home","traveller-camp","traveller-camp-setup","traveller-camp-tend","traveller-camp-pack"};
            final int[] alpineTitles={R.string.alpine_overview,R.string.alpine_bakery,R.string.alpine_walk,R.string.alpine_shore,R.string.alpine_bears,R.string.alpine_traveller,R.string.alpine_traveller_camp,R.string.alpine_camp_setup,R.string.alpine_camp_tend,R.string.alpine_camp_pack};
            android.view.SubMenu world=menu.getMenu().addSubMenu(0,202,0,R.string.review_alpine);
            for(int i=0;i<alpine.length;i++)world.add(0,120+i,i,alpineTitles[i]);
            menu.setOnMenuItemClickListener(item -> {
                int id=item.getItemId();
                if(id==200||id==201||id==202)return false;
                if(id>=100&&id<100+wx.length)SnowWebView.reviewMoment(view,wx[id-100]);
                else if(id>=110&&id<110+sky.length)SnowWebView.reviewMoment(view,sky[id-110]);
                else if(id>=120&&id<120+alpine.length)SnowWebView.reviewMoment(view,alpine[id-120]);
                else if(id>=0&&id<keys.length){if(keys[id].isEmpty())highlight(picks,0);SnowWebView.reviewMoment(view,keys[id]);}
                else return false;
                return true;
            });
            menu.show();
        });
        setContentView(root);
    }
    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private static void highlight(Button[] picks,int selected){
        for(int i=0;i<picks.length;i++){
            Button b=picks[i];b.setSelected(i==selected);b.setAlpha(i==selected?1f:.70f);
            b.setTypeface(null,i==selected?Typeface.BOLD:Typeface.NORMAL);
        }
    }
    private void setWallpaper(View ignored){
        // Don't keep a competing 3D preview running while the system creates its engine.
        if(view!=null){view.onPause();view.loadUrl("about:blank");}
        try{
            Intent intent=new Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER);
            intent.putExtra(WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT,new ComponentName(this,SnowWallpaperService.class));
            startActivity(intent);finish();
        }catch(ActivityNotFoundException unavailable){
            try{startActivity(new Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER));finish();}
            catch(ActivityNotFoundException none){Toast.makeText(this,R.string.no_live_wallpaper,Toast.LENGTH_LONG).show();recreate();}
        }
    }
    @Override protected void onPause(){super.onPause();if(view!=null)view.onPause();}
    @Override protected void onResume(){super.onResume();if(view!=null)view.onResume();}
    @Override protected void onDestroy(){if(view!=null){if(view.getParent() instanceof android.view.ViewGroup)((android.view.ViewGroup)view.getParent()).removeView(view);view.destroy();view=null;}super.onDestroy();}
}


package org.wunderforge.yolky.snowpreview;

import android.content.Context;
import android.util.Log;
import android.view.View;
import android.webkit.ConsoleMessage;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Locale;
import java.util.WeakHashMap;
import java.util.function.Consumer;

/** A network-free WebView shared by the preview and the Android wallpaper engine. */
final class SnowWebView {
    private static final String HOST="appassets.androidplatform.net";
    private static final String ROOT="https://"+HOST+"/index.html?map=approved&climate=melbourne&world=alpine&quality=";
    private static final WeakHashMap<WebView,String> pendingSeasons=new WeakHashMap<>();
    private SnowWebView(){}

    static WebView create(Context context){return create(context,false,false);}
    static WebView create(Context context,boolean forWallpaper,boolean applied){
        return create(context,forWallpaper,applied,null);
    }
    static WebView create(Context context,boolean forWallpaper,boolean applied,Consumer<WebView> onExit){
        final WebView v=new WebView(context);
        v.setBackgroundColor(0xff101820);
        v.setOnLongClickListener(ignored -> true);
        v.setLongClickable(false);
        v.setHapticFeedbackEnabled(false);
        v.setOverScrollMode(View.OVER_SCROLL_NEVER);
        v.getSettings().setJavaScriptEnabled(true);
        // Both the Activity and the wallpaper's copied MotionEvents go
        // straight to the canvas; no competing WebView pinch recognizer.
        v.getSettings().setSupportZoom(false);
        v.getSettings().setBuiltInZoomControls(false);
        v.getSettings().setDomStorageEnabled(true);
        v.getSettings().setAllowFileAccess(false);
        v.getSettings().setAllowContentAccess(false);
        v.getSettings().setMixedContentMode(android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        v.getSettings().setUseWideViewPort(true);
        v.getSettings().setLoadWithOverviewMode(false);
        v.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onConsoleMessage(ConsoleMessage message){
                if(message.messageLevel()==ConsoleMessage.MessageLevel.ERROR)
                    Log.w("YolkySnowWebView",message.message());
                return true;
            }
        });
        v.setWebViewClient(new WebViewClient(){
            @Override public void onPageFinished(WebView w,String url){
                // Sleep may have happened between loadUrl and the first document.
                if(applied&&w.isAttachedToWindow())syncCycle(w);
                if(!forWallpaper&&pendingSeasons.containsKey(w))sendSeason(w);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest req){
                return !HOST.equals(req.getUrl().getHost())||!"https".equals(req.getUrl().getScheme());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest req){
                if(!HOST.equals(req.getUrl().getHost())||!"https".equals(req.getUrl().getScheme()))return error(403,"Forbidden");
                String p=req.getUrl().getPath();
                if(p==null||p.contains("..")||p.indexOf('\\')>=0)return error(403,"Forbidden");
                final String file="/".equals(p)?"index.html":p.substring(1);
                try{
                    final String type=mime(file);
                    InputStream input=context.getAssets().open(file);
                    return new WebResourceResponse(type,type.startsWith("text/")||type.equals("application/javascript")?"UTF-8":null,input);
                }catch(Exception ex){
                    Log.w("YolkySnowWebView","Missing local asset: "+file);
                    return error(404,"Not Found");
                }
            }
            @Override public boolean onRenderProcessGone(WebView w,RenderProcessGoneDetail detail){
                if(onExit!=null){onExit.accept(w);return true;}
                Log.w("YolkySnowWebView","Web renderer exited. Restart preview to recover.");
                if(w.getParent() instanceof android.view.ViewGroup){
                    android.view.ViewGroup owner=(android.view.ViewGroup)w.getParent();
                    owner.removeView(w);
                    android.widget.TextView msg=new android.widget.TextView(owner.getContext());
                    msg.setGravity(android.view.Gravity.CENTER);msg.setTextColor(0xffeef3f8);
                    msg.setText("3D renderer closed. Reopen Yolky to try again.");
                    owner.addView(msg,new android.view.ViewGroup.LayoutParams(-1,-1));
                }
                // Owners may still have a reference during a lifecycle callback; remove but don't
                // destroy early. The owner releases this WebView in its regular onDestroy.
                return true;
            }
        });
        v.loadUrl(ROOT+"snowWall&native=1"+(applied?"&keepOrbit=1&session="+SnowWallpaperService.SESSION+
            "&wake="+SnowWallpaperService.currentCycle():forWallpaper?"":"&preview=1"));
        return v;
    }
    static void syncCycle(WebView v){
        // No native bridge or re-navigation: preserve simulation and renderer.
        // Remember callbacks delivered while the scene modules are still loading.
        v.evaluateJavascript("window.__snowCycle=Math.max(window.__snowCycle||0,"+
            SnowWallpaperService.currentCycle()+");window.__snowHome?.(window.__snowCycle)",null);
    }
    static void reviewMoment(WebView v,String mode){
        switch(mode){
            case "season-spring":case "season-summer":case "season-autumn":case "season-winter":case "season-live":
            case "weather-clear":case "weather-light":case "weather-heavy":case "weather-auto":
            case "friend":case "night":case "wolf":case "pack-den":case "wolf-hare":case "wolf-deer":case "hearth":
            case "sky-now":case "sky-noon":case "sky-tonight":case "sky-other-season":case "sky-winter-core":
            case "life-auto":case "life-empty":case "life-food":case "life-turn":case "pounce":
            case "owner":case "chores":case "visitors":case "food":case "water":case "sleep":case "trot":case "ramble":
            case "bakery":case "alpine-walk":case "shore-visit":case "alpine-overview":case "forest-bears":
            case "traveller-home":case "traveller-camp":case "traveller-camp-setup":case "traveller-camp-tend":case "traveller-camp-pack":break;
            default:mode="";
        }
        final String safe=mode;
        if(safe.startsWith("season-")){pendingSeasons.put(v,safe);sendSeason(v);return;}
        pendingSeasons.remove(v);
        v.evaluateJavascript("typeof window.__yolkyMoment==='function' && (window.__yolkyMoment('"+safe+"'),true)",
          ok->{if(!"true".equals(ok)&&v.isAttachedToWindow())
               v.loadUrl(ROOT+"snowWall&native=1&preview=1&review="+safe);});
    }
    private static void sendSeason(WebView v){
        final String mode=pendingSeasons.get(v);
        if(mode==null||!v.isAttachedToWindow())return;
        // Never reload a busy GLB during boot. Keep the newest requested season
        // both on the Java side (across page finish) and in this renderer document.
        v.evaluateJavascript("(function(){var k='"+mode+"';if(typeof window.__yolkyMoment==='function')return window.__yolkyMoment(k)===true;window.__yolkyPendingSeason=k;return false;})()",
            ok->{if("true".equals(ok)&&mode.equals(pendingSeasons.get(v)))pendingSeasons.remove(v);});
    }
    private static WebResourceResponse error(int code,String reason){
        return new WebResourceResponse("text/plain","UTF-8",code,reason,Collections.emptyMap(),
                new ByteArrayInputStream(reason.getBytes(StandardCharsets.UTF_8)));
    }
    private static String mime(String s){
        s=s.toLowerCase(Locale.ROOT);
        if(s.endsWith(".html"))return "text/html";
        if(s.endsWith(".js")||s.endsWith(".mjs"))return "application/javascript";
        if(s.endsWith(".css"))return "text/css";
        if(s.endsWith(".json"))return "application/json";
        if(s.endsWith(".wasm"))return "application/wasm";
        if(s.endsWith(".glb"))return "model/gltf-binary";
        if(s.endsWith(".webp"))return "image/webp";
        if(s.endsWith(".png"))return "image/png";
        if(s.endsWith(".jpg")||s.endsWith(".jpeg"))return "image/jpeg";
        if(s.endsWith(".svg"))return "image/svg+xml";
        if(s.endsWith(".ktx2"))return "image/ktx2";
        return "application/octet-stream";
    }
}


// Run real engine callbacks against a synchronous fake Android main loop.
// Does not emulate system composition or replace Android device tests.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-lifecycle-'));
const jdk=[process.env.JAVA_HOME,'D:/Softwares/Android/AndroidStudio/jbr'].find(
 d=>d&&fs.existsSync(path.join(d,'bin',process.platform==='win32'?'javac.exe':'javac')));
const bin=x=>jdk?path.join(jdk,'bin',x):x;
const source=fs.readFileSync('android/SnowWallpaperService.java','utf8')
 .replace(/^package .*;\r?$/gm,'').replace(/^import android\..*;\r?$/gm,'');
const stubs=`
class android { static class R {static class style {static int Theme_Material_NoActionBar_Fullscreen;}} }
class Log {static void e(Object... x){} static void w(Object... x){} static void i(Object... x){}}
class Looper {static Looper getMainLooper(){return null;}}
class Handler {
 static Handler current;
 Runnable task;int delay;
 Handler(Looper l){current=this;}
 void removeCallbacks(Runnable r){if(task==r)task=null;}
 void removeCallbacksAndMessages(Object o){task=null;}
 void postDelayed(Runnable r,int d){assert task==null;task=r;delay=d;}
 void post(Runnable r){postDelayed(r,0);}
 void drain(){Runnable t=task;task=null;if(t!=null)t.run();}
}
class SurfaceHolder {
 boolean valid=true; static int posters=0;
 SurfaceHolder getSurface(){return this;} boolean isValid(){return valid;}
 Canvas lockCanvas(){assert VirtualDisplay.live==0;posters++;return new Canvas();}
 void unlockCanvasAndPost(Canvas c){}
}
class WallpaperService {
 static boolean preview;
 Engine onCreateEngine(){return null;}
 class Engine {
  void onCreate(SurfaceHolder s){} void setTouchEventsEnabled(boolean b){} void setOffsetNotificationsEnabled(boolean b){}
  void onSurfaceCreated(SurfaceHolder s){} void onSurfaceChanged(SurfaceHolder s,int f,int w,int h){}
  void onSurfaceRedrawNeeded(SurfaceHolder s){} void onVisibilityChanged(boolean v){}
  void onTouchEvent(MotionEvent e){} void onSurfaceDestroyed(SurfaceHolder s){} void onDestroy(){}
  boolean isPreview(){return preview;}
 }
 DisplayManager getSystemService(Class<DisplayManager> t){return new DisplayManager();}
 WallpaperService getResources(){return this;} WallpaperService getDisplayMetrics(){return this;} int densityDpi=360;
 WallpaperService getAssets(){return this;} InputStream open(String s){return new java.io.ByteArrayInputStream(new byte[0]);}
}
class DisplayManager {
 static int VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY,VIRTUAL_DISPLAY_FLAG_PRESENTATION;
 VirtualDisplay createVirtualDisplay(String name,int w,int h,int d,SurfaceHolder s,int flags){return new VirtualDisplay(s);}
}
class VirtualDisplay {
 static VirtualDisplay last; static int live,created; SurfaceHolder bound;
 VirtualDisplay(SurfaceHolder s){created++;live++;assert live==1;last=this;bound=s;}
 Object getDisplay(){return this;}
 void setSurface(SurfaceHolder s){assert live==1;if(s!=null)assert bound==null&&s.valid;bound=s;}
 void release(){live--;bound=null;assert live==0;}
}
class Window {void addFlags(int a){} void clearFlags(int b){} void setWindowAnimations(int i){} void setLayout(int w,int h){}}
class WindowManager {static class LayoutParams {static int FLAG_HARDWARE_ACCELERATED,FLAG_FULLSCREEN,FLAG_DIM_BEHIND;}}
class Presentation {
 java.util.function.Consumer<Object> listener;
 Presentation(Object o,Object d,int i){} void setCancelable(boolean b){}
 Window getWindow(){return new Window();} Object getContext(){return this;}
 void setContentView(WebView w,ViewGroup.LayoutParams p){}
 void setOnDismissListener(java.util.function.Consumer<Object> l){listener=l;}
 void show(){} void dismiss(){listener.accept(this);}
}
class View {static int VISIBLE=0,INVISIBLE=4;}
class ViewGroup {void removeView(WebView w){} static class LayoutParams{LayoutParams(int w,int h){}}}
class SnowWebView {
 static WebView last;
 static WebView create(Object o,boolean wallpaper,boolean applied,java.util.function.Consumer<WebView> exit){
  assert wallpaper&&applied!=WallpaperService.preview;
  last=new WebView();last.exit=exit;return last;
 }
}
class WebView {
 java.util.function.Consumer<WebView> exit;
 int pauses,resumes,taps;boolean gone,hidden;
 Object getParent(){return new ViewGroup();} boolean isAttachedToWindow(){return !gone;}
 void setVisibility(int v){hidden=v==View.INVISIBLE;}
 void onPause(){assert hidden&&!gone;pauses++;}
 void onResume(){assert !hidden&&!gone;resumes++;}
 void invalidate(){assert !gone&&!hidden;}
 void destroy(){assert !gone;gone=true;}
 void dispatchTouchEvent(MotionEvent m){assert !gone&&!hidden;taps++;}
}
class MotionEvent {static MotionEvent obtain(MotionEvent m){return m;} void recycle(){}}
class Canvas {int getWidth(){return 10;}int getHeight(){return 20;}void drawBitmap(Object... o){}}
class Bitmap extends Canvas {}
class Paint {static int FILTER_BITMAP_FLAG;Paint(int flags){}}
class BitmapFactory {static Bitmap decodeStream(InputStream i){return new Bitmap();}}
class RectF {RectF(float... coords){}}

class Lifecycle {
 static SurfaceHolder bind(WallpaperService.Engine e,int w){
  SurfaceHolder s=new SurfaceHolder();e.onSurfaceCreated(s);e.onSurfaceChanged(s,0,w,1400);return s;
 }
 public static void main(String[] args){
  SnowWallpaperService svc=new SnowWallpaperService();WallpaperService.Engine e=svc.onCreateEngine();
  Handler h=Handler.current;SurfaceHolder s=bind(e,700);assert VirtualDisplay.live==0;
  e.onVisibilityChanged(true);WebView orig=SnowWebView.last;assert VirtualDisplay.live==1;
  s.valid=false;e.onVisibilityChanged(false);e.onVisibilityChanged(false);
  assert orig.pauses==1&&VirtualDisplay.last.bound==null;
  e.onTouchEvent(new MotionEvent());assert orig.taps==0;
  e.onSurfaceDestroyed(s);assert h.delay==1500&&h.task!=null;
  e.onVisibilityChanged(true);assert orig.resumes==0;
  s=bind(e,700);h.drain();e.onSurfaceRedrawNeeded(s);
  assert SnowWebView.last==orig&&orig.resumes==1&&VirtualDisplay.last.bound==s;
  e.onTouchEvent(new MotionEvent());assert orig.taps==1;
  for(int i=0;i<100;i++){e.onSurfaceDestroyed(s);s=bind(e,700);}
  assert VirtualDisplay.created==1&&orig.resumes==101&&orig.pauses==101;
  e.onSurfaceDestroyed(s);h.drain();assert orig.gone&&VirtualDisplay.live==0;
  s=bind(e,700);WebView cold=SnowWebView.last;assert !cold.gone&&cold!=orig;
  e.onSurfaceDestroyed(s);s=bind(e,850);assert cold.gone&&VirtualDisplay.live==1;
  WebView retry=SnowWebView.last;
  retry.exit.accept(retry);assert retry.gone&&VirtualDisplay.live==0;
  h.drain();assert VirtualDisplay.live==1&&SnowWebView.last!=retry;
  retry.exit.accept(retry);assert VirtualDisplay.live==1;
  WebView second=SnowWebView.last;second.exit.accept(second);
  h.drain();assert VirtualDisplay.live==0&&SurfaceHolder.posters==1;
  e.onSurfaceDestroyed(s);s=bind(e,850);assert VirtualDisplay.live==1;
  WebView hidden=SnowWebView.last;e.onVisibilityChanged(false);hidden.exit.accept(hidden);h.drain();
  assert VirtualDisplay.live==0&&hidden.gone&&h.task==null;
  e.onVisibilityChanged(true);assert VirtualDisplay.live==1;
  e.onSurfaceDestroyed(s);e.onDestroy();assert h.task==null&&VirtualDisplay.live==0;
  WallpaperService.preview=true;e=svc.onCreateEngine();e.onVisibilityChanged(true);
  s=bind(e,700);e.onSurfaceDestroyed(s);assert VirtualDisplay.live==0&&Handler.current.task==null;
  e.onDestroy();System.out.println("PASS: 101 same-size handoffs, expiry, resize, hidden input, crash retry, fallback, picker, teardown");
 }
}`;
const file=path.join(dir,'SnowWallpaperService.java');
fs.writeFileSync(file,source+'\n'+stubs);
execFileSync(bin('javac'),['-encoding','UTF-8',file],{windowsHide:true});
const output=execFileSync(bin('java'),['-ea','-cp',dir,'Lifecycle'],{windowsHide:true,encoding:'utf8'});
assert.match(output,/^PASS:/);
console.log(output.trim());

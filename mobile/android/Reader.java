package org.stream.audio;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.HapticFeedbackConstants;
import android.webkit.*;
import java.io.*;
import java.util.concurrent.*;
import org.json.*;

public final class Reader extends Activity {
    private static final String ORIGIN="https://appassets.androidplatform.net";
    private static final String PAGE=ORIGIN+"/index.html";
    private volatile byte[] preview;
    private WebView web;
    private Media media;
    private long lastTouch=-100;
    @SuppressWarnings("deprecation")
    private boolean touchAvailable(){
        android.os.Vibrator motor=(android.os.Vibrator)getSystemService(VIBRATOR_SERVICE);
        return motor!=null && motor.hasVibrator();
    }
    private void immersive(boolean on){
        if(android.os.Build.VERSION.SDK_INT>=30){
            android.view.WindowInsetsController c=getWindow().getInsetsController();
            if(c==null)return;
            int bars=android.view.WindowInsets.Type.systemBars();
            if(on){
                c.setSystemBarsBehavior(android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(bars);
            }else c.show(bars);
        }else{
            int mask=android.view.View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY|android.view.View.SYSTEM_UI_FLAG_FULLSCREEN|android.view.View.SYSTEM_UI_FLAG_HIDE_NAVIGATION;
            int flags=web.getSystemUiVisibility();
            web.setSystemUiVisibility(on?flags|mask:flags&~mask);
        }
    }
    private final android.media.AudioAttributes touchAttributes=new android.media.AudioAttributes.Builder()
        .setUsage(android.media.AudioAttributes.USAGE_ASSISTANCE_SONIFICATION)
        .setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
    @SuppressWarnings("deprecation")
    private boolean feedback(String kind,double level){
        long now=android.os.SystemClock.uptimeMillis();
        if(!web.hasWindowFocus()||!web.isShown()||now-lastTouch<("drag".equals(kind)?52:36))return false;
        int effect;
        switch(kind){
            case "drag": effect=level>.65?HapticFeedbackConstants.VIRTUAL_KEY:
                    (level<.4&&android.os.Build.VERSION.SDK_INT>=27?HapticFeedbackConstants.TEXT_HANDLE_MOVE:HapticFeedbackConstants.CLOCK_TICK);break;
            case "tick": effect=HapticFeedbackConstants.CLOCK_TICK;break;
            case "tap": effect=HapticFeedbackConstants.VIRTUAL_KEY;break;
            case "saved": effect=android.os.Build.VERSION.SDK_INT>=30 ?
                    HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.VIRTUAL_KEY;break;
            default:return false;
        }
        lastTouch=now;
        // Respect system touch feedback and the view's preference. Motor support
        // varies, including tablets with no adjustable amplitude.
        if(!web.isHapticFeedbackEnabled() || android.provider.Settings.System.getInt(
                getContentResolver(), android.provider.Settings.System.HAPTIC_FEEDBACK_ENABLED,1)==0)return false;
        if(level>=.58 && touchAvailable()){
            android.os.Vibrator motor=(android.os.Vibrator)getSystemService(VIBRATOR_SERVICE);
            int strength=(int)Math.round(Math.min(1,level)*255);
            int ms="drag".equals(kind)?(int)(10+level*15):"tick".equals(kind)?19:33;
            try{
                android.os.VibrationEffect pulse=android.os.VibrationEffect.createOneShot(ms,
                        motor.hasAmplitudeControl()?strength:android.os.VibrationEffect.DEFAULT_AMPLITUDE);
                motor.vibrate(pulse,touchAttributes);
                return true;
            }catch(RuntimeException unavailable){ /* Fall back to Android's standard control. */ }
        }
        return web.performHapticFeedback(effect);
    }
    private GeolocationPermissions.Callback location;
    private final ExecutorService io=Executors.newFixedThreadPool(3);

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(0xff103144);
        getWindow().setNavigationBarColor(0xff103144);
        web=new WebView(this);
        media=new Media(this);
        android.widget.FrameLayout container=new android.widget.FrameLayout(this);
        container.addView(web);
        setContentView(container);
        if(android.os.Build.VERSION.SDK_INT>=35){
            getWindow().setDecorFitsSystemWindows(false);
            container.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets bars=insets.getInsets(android.view.WindowInsets.Type.systemBars()
                    |android.view.WindowInsets.Type.displayCutout()|android.view.WindowInsets.Type.ime());
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
                return android.view.WindowInsets.CONSUMED;
            });
            container.requestApplyInsets();
        }
        if(android.os.Build.VERSION.SDK_INT>=33){
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::readerBack);
        }
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        if(BuildConfig.DEBUG)settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req){
                Uri uri=req.getUrl();
                if(!"appassets.androidplatform.net".equals(uri.getHost()))return null;
                String path=uri.getPath();
                if(path!=null && path.matches("/(index\\.html|app\\.js|media/image-[0-9]+\\.jpg)")){
                    byte[] script=preview;
                    if(path.equals("/app.js")&&script!=null)return new WebResourceResponse("text/javascript","UTF-8",new ByteArrayInputStream(script));
                    String type=path.endsWith(".html")?"text/html":path.endsWith(".js")?"text/javascript":"image/jpeg";
                    try{return new WebResourceResponse(type,type.startsWith("text")?"UTF-8":null,getAssets().open(path.substring(1)));}
                    catch(IOException ignored){}
                }
                return new WebResourceResponse("text/plain","UTF-8",null);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){
                Uri u=request.getUrl();
                if(PAGE.equals(u.toString()))return false;
                if("https".equals(u.getScheme()) && request.isForMainFrame()){
                    try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(android.content.ActivityNotFoundException ignored){}
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onGeolocationPermissionsShowPrompt(String origin,GeolocationPermissions.Callback callback){
                if(!ORIGIN.equals(origin)){callback.invoke(origin,false,false);return;}
                if(checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED){
                    callback.invoke(origin,true,false);return;
                }
                location=callback;
                requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION},23);
            }
        });
        web.addJavascriptInterface(new Bridge(),"StreamAndroid");
        web.loadUrl(PAGE);
    }
    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] grants){
        super.onRequestPermissionsResult(code,permissions,grants);
        if(code==23 && location!=null){
            location.invoke(ORIGIN,grants.length>0 && grants[0]==PackageManager.PERMISSION_GRANTED,false);
            location=null;
        }
    }
    @Override public void onBackPressed(){readerBack();}
    private void readerBack(){
        web.evaluateJavascript("window.streamBack && window.streamBack()",result->{
            if(!"true".equals(result))moveTaskToBack(true);
        });
    }
    @Override protected void onDestroy(){
        io.shutdownNow();
        web.removeJavascriptInterface("StreamAndroid");
        web.destroy();
        super.onDestroy();
    }
    private void reply(int n,boolean ok,String value){
        runOnUiThread(()->{
            if(!isDestroyed()&&PAGE.equals(web.getUrl()))
                web.evaluateJavascript("window.streamReply("+n+","+ok+","+JSONObject.quote(value)+")",null);
        });
    }
    private final class Bridge {
        @JavascriptInterface public void send(int n,String json){
            runOnUiThread(()->{
                if(isDestroyed()||!PAGE.equals(web.getUrl()))return;
                try{
                    JSONObject body=new JSONObject(json), data=body.getJSONObject("data");
                    String op=body.getString("op");
                    switch(op){
                        case "state":
                            reply(n,true,PlaybackService.active==null?"":PlaybackService.active.snapshot());return;
                        case "load":case "queue":
                            String tracks=media.playlist(data);
                            if(op.equals("queue"))PlaybackService.update(tracks);
                            else if(PlaybackService.active!=null)PlaybackService.active.load(tracks);
                            else startForegroundService(new Intent(Reader.this,PlaybackService.class).putExtra("load",tracks));
                            break;
                        case "pause":case "play":case "stop":case "seek":
                            if(PlaybackService.active!=null)PlaybackService.active.command(op,data.optString("value",""));
                            break;
                        case "immersive":immersive(data.optBoolean("value"));break;
                        case "hasHaptics":reply(n,true,touchAvailable()?"3":"0");return;
                        case "haptic":reply(n,true,feedback(data.optString("kind",""),data.optDouble("level",.4))?"1":"0");return;
                        case "theme":
                            int color=0xff000000 | data.getInt("color");
                            web.setBackgroundColor(color);
                            ((android.view.View)web.getParent()).setBackgroundColor(color);
                            getWindow().setStatusBarColor(color);
                            getWindow().setNavigationBarColor(color);
                            boolean light=android.graphics.Color.luminance(color)>.35;
                            if(android.os.Build.VERSION.SDK_INT>=30){
                                int flags=android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                                getWindow().getInsetsController().setSystemBarsAppearance(light?flags:0,flags);
                            } else getWindow().getDecorView().setSystemUiVisibility(light ?
                                android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR | android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR : 0);
                            break;
                        case "debug":
                            if(BuildConfig.DEBUG)android.util.Log.i("StreamPreview",data.getString("message"));
                            break;
                        case "preview":
                            if(!BuildConfig.DEBUG)throw new IllegalStateException();
                            io.execute(()->{
                                try{
                                    String host=data.getString("ip");
                                    if(host.isEmpty()){preview=null;reply(n,true,"reload");return;}
                                    JSONObject changed=media.preview(host,data.optString("id"),getAssets());
                                    if(changed!=null)preview=changed.getString("script").getBytes("UTF-8");
                                    reply(n,true,changed==null?"":changed.getString("id"));
                                }catch(Exception failed){reply(n,true,"unavailable");}
                            });
                            return;
                        case "share":
                            Intent intent=new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,data.getString("text"));
                            startActivity(Intent.createChooser(intent,"分享溪水旁"));
                            break;
                        case "cancel":media.cancel(data.getString("id"));break;
                        case "download":case "lookup":case "list":case "remove":
                            io.execute(()->{
                                try{reply(n,true,media.request(op,data));}
                                catch(Exception failed){reply(n,false,"网络或存储不可用");}
                            });
                            return;
                        default:throw new IllegalArgumentException();
                    }
                    reply(n,true,"");
                }catch(Exception failed){reply(n,false,"无法完成操作");}
            });
        }
    }
}

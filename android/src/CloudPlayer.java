package app.luneko.mobile;

import android.net.Uri;
import android.os.*;
import android.webkit.*;
import android.view.*;
import java.util.Scanner;
import org.json.*;

final class CloudPlayer extends WebViewClient {
    static final String ORIGIN="https://widget.luneko.invalid";
    final Playback owner;
    final Library lib;
    final WebView page;
    String url;
    private static String html,tempo;
    int serial;
    boolean warming,supportsTempo;
    final Handler timer=new Handler(Looper.getMainLooper());
    WebMessagePort port;
    boolean wanted=true,started;
    final Runnable timeout=()->fail();

    CloudPlayer(Playback service,String uri,boolean warm)throws Exception{
        warming=warm;wanted=!warm;
        owner=service;lib=owner.lib;url=uri;
        if(html==null)try(Scanner s=new Scanner(service.getAssets().open("widget.html"),"UTF-8")){html=s.useDelimiter("\\A").next();}
        page=new WebView(service);
        WebSettings settings=page.getSettings();
        settings.setAllowFileAccess(false);settings.setAllowContentAccess(false);
        settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setUserAgentString(ImportLikes.DESKTOP);
        
        try{
            if(tempo==null)try(Scanner s=new Scanner(service.getAssets().open("tempo.js"),"UTF-8")){tempo=s.useDelimiter("\\A").next();}
            if(androidx.webkit.WebViewFeature.isFeatureSupported(androidx.webkit.WebViewFeature.DOCUMENT_START_SCRIPT)){
                androidx.webkit.WebViewCompat.addDocumentStartJavaScript(page,tempo,java.util.Collections.singleton("https://w.soundcloud.com"));
                supportsTempo=true;
            }
        }catch(Exception|LinkageError ignored){}
        if(!warm)lib.tempoAvailable=supportsTempo;
        page.setWebViewClient(this);
        page.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        page.setFocusable(false);
        page.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT,false);
        attach();
        page.loadDataWithBaseURL(ORIGIN+"/",html,"text/html","UTF-8",null);
        timer.postDelayed(timeout,30000);
    }
    void attach(){
        if(lib.view!=null&&page.getParent()==null)
            lib.view.root.addView(page,0,new ViewGroup.LayoutParams(-1,(int)(166*page.getResources().getDisplayMetrics().density)));
    }
    void detach(){if(page.getParent() instanceof ViewGroup)((ViewGroup)page.getParent()).removeView(page);}
    public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){
        return r.isForMainFrame()||!"https".equals(r.getUrl().getScheme())||!"w.soundcloud.com".equals(r.getUrl().getHost());
    }
    public void onPageFinished(WebView w,String u){
        if(!active()||port!=null)return;
        WebMessagePort[] pair=w.createWebMessageChannel();port=pair[0];
        port.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
            public void onMessage(WebMessagePort channel,WebMessage msg){
                if(!active()||channel!=port)return;
                try{
                    JSONArray data=new JSONArray(msg.getData());
                    if(data.optInt(2,0)!=serial)return;
                    if("art".equals(data.getString(0))){
                        String art=data.optString(1);
                        if(warming){if(Covers.valid(art))lib.covers.sources.put(url,art);return;}
                        if(Covers.valid(art)&&!art.equals(lib.covers.sources.get(url))){
                            lib.covers.sources.put(url,art);
                            if(!url.contains("/sets/"))lib.current().put("art",art);
                            owner.readArt();
                        }
                        return;
                    }
                    if(warming){owner.blend.event(CloudPlayer.this,data);return;}
                    event(data.getString(0),Math.max(0,data.optInt(1)));
                }catch(JSONException ignored){}
            }
        });
        w.postWebMessage(new WebMessage(new JSONArray().put(url).put(warming?0:lib.volume()).put(Math.round(lib.speed*100)).put(lib.eq).put(wanted).toString(),new WebMessagePort[]{pair[1]}),Uri.parse(ORIGIN));
        if(!warming&&!lib.tempoAvailable)equalize();
        if(!wanted)send("pause",0);
    }
    boolean active(){return owner.cloud==this||owner.blend.nextWeb==this;}
    void change(String uri){
        url=uri;serial++;wanted=true;started=false;
        lib.tempoAvailable=supportsTempo;
        timer.removeCallbacks(timeout);timer.postDelayed(timeout,20000);
        try{
            JSONObject item=new JSONObject().put("url",uri).put("volume",lib.volume()).put("id",serial);
            port.postMessage(new WebMessage(new JSONArray().put("load").put(item).toString()));
        }catch(JSONException e){fail();}
    }
    void equalize(){
        if(!lib.tempoAvailable){
            lib.eqStatus="Для эффектов SoundCloud обнови Android System WebView";lib.update();return;
        }
        if(port!=null)port.postMessage(new WebMessage(new JSONArray().put("eq").put(lib.eq).toString()));
    }
    void send(String op,int n){
        if(port!=null)port.postMessage(new WebMessage(new JSONArray().put(op).put(n).toString()));
    }
    void setPlaying(boolean play){
        wanted=play;timer.removeCallbacks(timeout);
        if(play){lib.loading=true;timer.postDelayed(timeout,30000);}
        else{lib.loading=lib.playing=false;}
        send(play?"play":"pause",0);owner.status();
    }
    void event(String type,int n){
        switch(type){
            case "eq":
                lib.eqStatus=n==1?"":"Этот поток SoundCloud не поддерживает эквалайзер";lib.update();break;
            case "applied":
                if(n!=Math.round(lib.speed*100)&&n==100&&lib.speed!=1)lib.message("WebView не применил скорость");
                break;
            case "play":
                if(!wanted){send("pause",0);return;}
                timer.removeCallbacks(timeout);started=true;lib.loading=false;lib.playing=true;lib.countTime();owner.status();break;
            case "pause":
                lib.listening.reset();if(started&&lib.playing){lib.playing=false;lib.loading=false;owner.status();}break;
            case "duration":if(n>0&&n!=lib.duration){lib.duration=n;owner.status();}break;
            case "position":
                if(!wanted)return;
                boolean jumped=Math.abs(lib.position-n)>3000;
                lib.position=n;lib.countTime();owner.blend.check();
                if(jumped)owner.status();else lib.progress();break;
            case "error":fail();break;
            case "end":
                if(!wanted)return;
                lib.position=0;
                if(lib.advance())owner.skip(1);
                else{setPlaying(false);send("seek",0);}break;
        }
    }
    public boolean onRenderProcessGone(WebView view,RenderProcessGoneDetail detail){
        fail();return true;
    }
    void fail(){
        if(warming&&owner.blend.nextWeb==this){owner.blend.cancel();return;}
        if(owner.cloud!=this)return;
        if(serial>0&&!started&&wanted){
            // Retry once in a new player when widget.load fails.
            owner.load(lib.index,true);return;
        }
        lib.cloudError=true;owner.closePlayer();
    }
    void destroy(){
        timer.removeCallbacksAndMessages(null);
        if(port!=null){port.close();port=null;}
        detach();page.destroy();
    }
}

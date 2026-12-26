package app.luneko.mobile;

import android.net.Uri;
import android.os.*;
import android.webkit.*;
import java.util.*;
import org.json.*;

final class ImportLikes extends WebViewClient {
    static final String DESKTOP="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
    final boolean search;
    final Main main;
    final Handler timer=new Handler(Looper.getMainLooper());
    final Map<String,JSONObject> found=new LinkedHashMap<>();
    final String script;
    WebView page;
    String target;
    int stalls;
    static final String BASE="https://soundcloud.com/";
    static String profile(String raw){
        String s=raw.trim().split("[?#]",-1)[0].replaceFirst("/$","")
            .replaceFirst("^(?:https?://)?(?:(?:m|www)[.])?soundcloud[.]com/","")
            .replaceFirst("^@","").replaceFirst("/likes$","");
        if(!s.matches("[a-zA-Z0-9_-]{1,100}")||s.matches("discover|stream|search|you|upload|charts|settings|signin|popular"))return null;
        return BASE+s+"/likes";
    }
    ImportLikes(Main m,String raw)throws Exception{this(m,raw,false);}
    ImportLikes(Main m,String raw,boolean query)throws Exception{
        search=query;
        main=m;
        try(Scanner s=new Scanner(m.getAssets().open("scan.js"),"UTF-8")){script=s.useDelimiter("\\A").next();}
        target=search?BASE+"search/sounds?q="+Uri.encode(raw):profile(raw);
        String url=raw.trim().split("[?#]",-1)[0];
        if(target==null&&!url.matches("https://on[.]soundcloud[.]com/[a-zA-Z0-9_-]+/?")){
            report("Вставь ссылку на профиль, например soundcloud.com/имя",false,false);return;
        }
        page=m.browser();
        WebSettings settings=page.getSettings();
        settings.setDomStorageEnabled(true);
        settings.setUserAgentString(DESKTOP);settings.setLoadsImagesAutomatically(false);
        settings.setUseWideViewPort(true);settings.setLoadWithOverviewMode(true);
        page.setImportantForAccessibility(android.view.View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        page.setFocusable(false);
        page.setWebViewClient(this);
        m.root.addView(page,0);
        m.importer=this;
        if(!search)report("Открываю публичные лайки…",true,false);
        page.loadUrl(target==null?url:target);
        timeout();
    }
    void timeout(){
        timer.removeCallbacksAndMessages(null);
        timer.postDelayed(()->finish(true),35000);
    }
    public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){
        Uri u=r.getUrl();
        if(!"https".equals(u.getScheme()))return true;
        if(!r.isForMainFrame())return false;
        String cleaned=u.toString().split("[?#]",-1)[0].replaceFirst("/$","");
        if(search)return !cleaned.equals(BASE+"search/sounds");
        if(target!=null)return !target.equals(cleaned);
        if(!"soundcloud.com".equals(u.getHost())&&!"m.soundcloud.com".equals(u.getHost()))return true;
        String resolved=profile(cleaned);
        if(resolved==null){timer.post(()->finish(true));return true;}
        target=resolved;
        timer.post(()->{if(page!=null)page.loadUrl(target);});
        return true;
    }
    public void onPageFinished(WebView w,String url){
        if(page==null||target==null||!search&&!url.split("[?#]",-1)[0].replaceFirst("/$","").equals(target))return;
        timeout();timer.postDelayed(this::scan,700);
    }
    public void onReceivedError(WebView w,WebResourceRequest r,WebResourceError e){
        if(r.isForMainFrame()&&e.getErrorCode()!=ERROR_UNKNOWN)timer.post(()->finish(true));
    }
    public boolean onRenderProcessGone(WebView view,RenderProcessGoneDetail detail){
        if(page==view)finish(true);return true;
    }
    void scan(){
        if(page==null)return;
        page.evaluateJavascript(script,raw->{
            if(page==null)return;
            try{
                JSONObject data=new JSONObject(raw);
                JSONArray items=data.getJSONArray("items");
                int old=found.size();
                for(int i=0;i<items.length()&&i<40;i++){
                    JSONArray a=items.getJSONArray(i);
                    String path=a.getString(0);
                    if(path.length()>500||!path.matches("/[a-zA-Z0-9_-]+/(sets/)?[a-zA-Z0-9_-]+"))continue;
                    String uri="https://soundcloud.com"+path;
                    String artwork=a.optString(3);
                    found.put(uri,new JSONObject().put("art",Covers.valid(artwork)?artwork:"").put("uri",uri).put("title",a.getString(1)).put("artist",a.getString(2)+" · SoundCloud").put("liked",true));
                }
                if(search){
                    if(!found.isEmpty()||++stalls>=12){finish(false);return;}
                    timer.postDelayed(this::scan,900);return;
                }
                stalls=found.size()>old?0:stalls+1;
                if(stalls>=(found.isEmpty()||data.optBoolean("busy")?18:8)){finish(found.isEmpty()||data.optBoolean("busy"));return;}
                if(found.size()>old)report("Найдено лайков: "+found.size()+" · загружаю дальше…",true,true);
                timeout();timer.postDelayed(this::scan,items.length()==40?100:1000);
            }catch(Exception e){finish(true);}
        });
    }
    void report(String text,boolean running,boolean save){
        main.web.evaluateJavascript("importStatus("+JSONObject.quote(text)+","+running+","+save+")",null);
    }
    void finish(boolean partial){
        if(page==null)return;
        destroy();
        if(search){
            main.results.clear();main.results.addAll(found.values());
            JSONArray rows=new JSONArray();
            for(JSONObject row:main.results){row.remove("liked");main.lib.covers.register(row);rows.put(row);}
            main.web.evaluateJavascript("searchDone("+rows+")",null);return;
        }
        if(found.isEmpty()){report("Лайки не найдены. Проверь ссылку, доступность профиля и подключение к SoundCloud или VPN.",false,false);return;}
        Library lib=main.lib;
        int added=0;
        for(JSONObject song:lib.songs){
            JSONObject match=found.get(song.optString("uri"));
            if(match==null)continue;
            if(!song.optBoolean("liked"))added++;
            try{if(!match.optString("art").isEmpty())song.put("art",match.optString("art"));song.put("liked",true).put("title",match.getString("title")).put("artist",match.getString("artist"));}catch(JSONException ignored){}
            found.remove(song.optString("uri"));
        }
        added+=found.size();lib.songs.addAll(found.values());
        if(lib.index<0)lib.index=0;
        lib.prefs.edit().putString("profile",target).apply();
        lib.save();main.web.evaluateJavascript("importDone()",null);
        lib.message((partial?"Сохранено частично. ":"")+"Новых лайков: "+added);
    }
    void destroy(){
        timer.removeCallbacksAndMessages(null);
        main.importer=null;
        if(page!=null){main.root.removeView(page);page.stopLoading();page.destroy();page=null;}
    }
}




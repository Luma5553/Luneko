package app.luneko.mobile;
import android.app.*;
import android.content.*;
import android.database.Cursor;
import android.net.Uri;
import android.os.*;
import android.provider.OpenableColumns;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.util.*;
import org.json.*;

public class Main extends Activity {
    Library lib;
    FrameLayout root;
    WebView web;
    
    ImportLikes importer;
    final ArrayList<JSONObject> results=new ArrayList<>();
    int sent=-1;
    String cover,outbound;
    boolean useSettings;
    void resetBlend(){
        if(lib.service!=null){lib.service.blend.cancel();lib.service.blend.attempted=false;}
    }
    public void onCreate(Bundle b){
        super.onCreate(b);
        lib=Library.get(this);
        root=new FrameLayout(this);
        root.setBackgroundColor(0xff100f19);
        if(Build.VERSION.SDK_INT>=30)KeyboardInsets.install(getWindow(),root);
        setContentView(root);
        web=browser();root.addView(web);
        web.getSettings().setBlockNetworkLoads(false);
        web.getSettings().setDomStorageEnabled(true);
        web.setWebViewClient(new WebViewClient(){
            public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
                Uri u=r.getUrl();
                String name=u.getLastPathSegment();
                if(u.toString().startsWith(ORIGIN+"/background?")){
                    try{return new WebResourceResponse("image/jpeg",null,openFileInput("wall.jpg"));}catch(Exception ignored){}
                }
                if(u.toString().startsWith(ORIGIN+"/thumb?")){
                    String key=u.getQueryParameter("track");
                    boolean full="1".equals(u.getQueryParameter("full"));
                    return new WebResourceResponse("image/jpeg",null,lib.covers.stream(key,full));


                }
                if(name!=null&&u.toString().equals(ORIGIN+"/"+name)&&name.matches("index[.]html|player[.]js|extras[.]js|lumi[.](js|css)|logo[.]png|dj-[a-z]+[.]png")){
                    try{return new WebResourceResponse(name.endsWith(".png")?"image/png":name.endsWith(".css")?"text/css":name.endsWith(".js")?"application/javascript":"text/html","UTF-8",getAssets().open(name));}
                    catch(Exception ignored){}
                }
                if(u.getScheme()!=null&&u.getScheme().startsWith("http"))
                    return new WebResourceResponse("text/plain","UTF-8",null);
                return null;
            }
            public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){
                return r.isForMainFrame()||!"https".equals(r.getUrl().getScheme());
            }
            public void onPageFinished(WebView w,String url){
                if(!url.equals(ORIGIN+"/index.html"))return;
                WebMessagePort[] pair=w.createWebMessageChannel();
                port=pair[0];
                port.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
                    public void onMessage(WebMessagePort channel,WebMessage msg){
                        if(isDestroyed()||channel!=port)return;
                        try{
                            JSONArray args=new JSONArray(msg.getData());
                            command(args.getString(0),args.getString(1));
                        }catch(Exception e){lib.message("Не удалось выполнить действие");}
                    }
                });
                w.postWebMessage(new WebMessage("connect",new WebMessagePort[]{pair[1]}),Uri.parse(ORIGIN));
                sent=-1;cover=null;refresh();
            }
        });
        web.loadUrl(ORIGIN+"/index.html");
    }
    static final String ORIGIN="https://appassets.androidplatform.net";
    WebMessagePort port;
    WebView browser(){
        WebView w=new WebView(this);
        w.setBackgroundColor(0xff100f19);
        WebSettings s=w.getSettings();s.setJavaScriptEnabled(true);
        s.setAllowFileAccess(false);s.setAllowContentAccess(false);
        return w;
    }
    public void onResume(){
        super.onResume();lib.view=this;
        if(lib.service!=null){
            if(lib.service.cloud!=null)lib.service.cloud.attach();
            if(lib.service.blend.nextWeb!=null)lib.service.blend.nextWeb.attach();
        }
        refresh();
    }
    public void onPause(){lib.view=null;lib.bookmark();super.onPause();}
    public void onDestroy(){
        if(importer!=null)importer.destroy();
        if(lib.service!=null)for(CloudPlayer w:new CloudPlayer[]{lib.service.cloud,lib.service.blend.nextWeb})
            if(w!=null&&w.page.getParent()==root)w.detach();
        if(port!=null)port.close();root.removeView(web);web.destroy();super.onDestroy();
    }
    public void onBackPressed(){
        if(port==null)moveTaskToBack(true);
        else web.evaluateJavascript("window.backSheet && backSheet()",v->{if(!"true".equals(v))moveTaskToBack(true);});
    }
    void refresh(){
        if(isDestroyed())return;
        try{
            JSONObject s=new JSONObject().put("i",lib.index).put("pos",lib.position).put("dur",lib.duration)
                .put("tempoAvailable",lib.tempoAvailable).put("cloudError",lib.cloudError).put("playing",lib.playing).put("loading",lib.loading).put("speed",lib.speed)
                .put("minutes",lib.listening.total/60000).put("eq",lib.eq.toString()).put("eqStatus",lib.eqStatus)
                .put("volume",lib.volume()).put("motion",lib.prefs.getBoolean("motion",true))
                .put("fade",lib.prefs.getInt("fade",0)).put("haptics",lib.prefs.getBoolean("haptics",true))
                .put("preload",lib.prefs.getBoolean("preload",true))
                .put("unplug",lib.prefs.getBoolean("unplug",true)).put("bg",lib.prefs.getLong("bg",0))
                .put("advance",lib.advance()).put("theme",lib.prefs.getString("theme","violet"));
            if(sent!=lib.revision){s.put("profile",lib.prefs.getString("profile","")).put("songs",new JSONArray(lib.songs));sent=lib.revision;}
            if(!lib.cover.equals(cover)){cover=lib.cover;s.put("cover",cover);}
            web.evaluateJavascript("window.sync && window.sync("+s+")",null);
        }catch(JSONException ignored){}
    }
    void command(String op,String arg)throws Exception{
        Playback p=lib.service;
        switch(op){
            case "haptic":if(lib.prefs.getBoolean("haptics",true))web.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);break;
            case "fade":resetBlend();lib.prefs.edit().putInt(op,Math.max(0,Math.min(7,Integer.parseInt(arg)))).apply();refresh();break;
            case "updates":Updates.check(this);break;
            case "gallery":startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("image/*").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION),2);break;
            case "clearBg":deleteFile("wall.jpg");lib.prefs.edit().remove("bg").apply();refresh();break;
            case "scan":
                JSONObject doc=new JSONObject(arg).put("total",lib.listening.total);
                useSettings=doc.optBoolean("settings");outbound=doc.toString();
                startActivityForResult(new Intent(this,Scan.class),3);break;
            case "developer":
                startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://t.me/squid_gamer_SEASON_3_SAN_GEHYN")));break;
            case "equalizer":resetBlend();
                JSONArray bands=new JSONArray(arg);
                if(bands.length()!=5)return;
                for(int band=0;band<5;band++)bands.put(band,Math.max(-10,Math.min(10,bands.getInt(band))));
                lib.eq=bands;lib.prefs.edit().putString("eq",bands.toString()).apply();
                if(p!=null)p.equalize();refresh();break;
            case "queue":case "queueEdit":if(op.equals("queueEdit"))resetBlend();
                JSONObject payload=new JSONObject(arg);
                JSONArray tracks=payload.getJSONArray("ids");
                lib.queue.clear();
                for(int k=0;k<tracks.length();k++){
                    int at=tracks.optInt(k,-1);
                    if(lib.valid(at))lib.queue.add(lib.songs.get(at).optString("uri"));
                }
                lib.onlyLikes=false;
                if(op.equals("queue"))start(payload.getInt("first"),true);
                break;
            case "volume":
                lib.prefs.edit().putInt(op,Math.max(0,Math.min(100,Integer.parseInt(arg)))).apply();
                if(p!=null)p.volume();refresh();break;
            case "preload":case "advance":resetBlend();
            case "unplug":case "haptics":case "motion":
                lib.prefs.edit().putBoolean(op,Boolean.parseBoolean(arg)).apply();refresh();break;
            case "theme":
                if(arg.matches("violet|mint|black|custom|cover"))lib.prefs.edit().putString(op,arg).apply();
                refresh();break;
            case "external":
                if(lib.valid(lib.index)&&lib.online(lib.index)){
                    Uri url=Uri.parse(lib.current().optString("uri"));
                    if("soundcloud.com".equals(url.getHost()))startActivity(new Intent(Intent.ACTION_VIEW,url));
                }break;
            case "pick":
                startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("audio/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION),1);break;
            case "cancel":if(importer!=null)importer.destroy();break;
            case "saveLikes":if(importer!=null)importer.finish(true);break;
            case "search":
                if(importer!=null)importer.destroy();
                String q=arg.trim();
                if(!q.isEmpty())try{new ImportLikes(this,q,true);}catch(Exception ex){web.evaluateJavascript("searchDone([])",null);}
                break;
            case "result":case "saveResult":
                JSONObject row=results.get(Integer.parseInt(arg));
                int idx=lib.find(row.getString("uri"));
                if(idx<0){
                    idx=lib.songs.size();lib.songs.add(row);
                    if(lib.index<0)lib.index=idx;
                    lib.save();
                }
                if(op.equals("saveResult"))lib.like(idx);
                else{lib.queue.clear();lib.onlyLikes=false;web.evaluateJavascript("backSheet()",null);start(idx,true);}
                break;
            case "profile":if(importer==null)new ImportLikes(this,arg);break;
            case "link":link(arg.trim());break;
            case "like":lib.like(Integer.parseInt(arg));break;
            case "remove":
                int i=Integer.parseInt(arg);
                if(lib.valid(i))new AlertDialog.Builder(this).setTitle("Убрать из библиотеки?")
                    .setMessage(lib.songs.get(i).optString("title")+"\nИсходный файл останется на месте.")
                    .setNegativeButton("Отмена",null).setPositiveButton("Убрать",(d,n)->{lib.remove(i);}).show();
                break;
            case "speed":resetBlend();
                lib.speed=Math.min(150,Math.max(50,Integer.parseInt(arg)))/100f;
                if(p!=null)p.rate();lib.bookmark();refresh();break;
            case "seek":if(p!=null)p.seek(Integer.parseInt(arg));break;
            case "select":case "liked":
                lib.queue.clear();lib.onlyLikes=op.equals("liked");start(Integer.parseInt(arg),true);break;
            case "step":
                int j=lib.next(arg.equals("-1")?-1:1,true);
                if(j>=0)start(j,true);else lib.message("В очереди нет треков");break;
            case "toggle":
                if(p!=null&&p.cloud!=null){if(lib.playing||lib.loading)p.pause(false);else p.play();return;}
                if(lib.loading){if(p!=null)p.closePlayer();return;}
                if(p!=null&&p.ready){if(lib.playing)p.pause(false);else p.play();}
                else start(lib.index,false);break;
        }
    }
    void start(int i,boolean restart){
        if(!lib.valid(i))return;
        String u=lib.songs.get(i).optString("uri");
        startForegroundService(new Intent(this,Playback.class).setAction("load").putExtra("uri",u).putExtra("restart",restart));
    }
    void link(String raw)throws Exception{
        String u=raw.split("[?#]",2)[0].replaceFirst("^https://(www|m)[.]","https://").replaceFirst("/$","");
        if(!u.matches("https://soundcloud[.]com/[a-zA-Z0-9_-]+/(sets/)?[a-zA-Z0-9_-]+")){
            lib.message("Нужна полная ссылка https://soundcloud.com/автор/трек");return;
        }
        if(lib.find(u)<0){
            String[] parts=u.split("/");
            lib.songs.add(new JSONObject().put("uri",u).put("title",parts[parts.length-1].replace('-',' ')).put("artist",parts[3]+" · SoundCloud"));
            if(lib.index<0)lib.index=0;
            lib.save();
        }
        web.evaluateJavascript("backSheet()",null);
        lib.queue.clear();lib.onlyLikes=false;start(lib.find(u),true);
    }
    protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==3){
            if(result==RESULT_OK&&data!=null&&outbound!=null)Transfer.run(this,data.getStringExtra("payload"),outbound,useSettings);
            outbound=null;return;
        }
        if(request==2&&result==RESULT_OK&&data!=null){
            Uri photo=data.getData();
            new Thread(()->{
                try(java.io.InputStream in=getContentResolver().openInputStream(photo)){
                    java.io.ByteArrayOutputStream bytes=new java.io.ByteArrayOutputStream();
                    byte[] buf=new byte[16384];
                    for(int n;(n=in.read(buf))!=-1;){
                        if(bytes.size()+n>16*1024*1024)throw new java.io.IOException();
                        bytes.write(buf,0,n);
                    }
                    android.graphics.Bitmap b=Covers.decode(bytes.toByteArray(),1800);
                    if(b==null)throw new java.io.IOException();
                    try(java.io.FileOutputStream out=openFileOutput("wall.tmp",MODE_PRIVATE)){
                        if(!b.compress(android.graphics.Bitmap.CompressFormat.JPEG,87,out))throw new java.io.IOException();
                    }finally{b.recycle();}
                    if(!getFileStreamPath("wall.tmp").renameTo(getFileStreamPath("wall.jpg")))throw new java.io.IOException();
                    lib.prefs.edit().putLong("bg",System.currentTimeMillis()).apply();
                    runOnUiThread(lib::update);
                }catch(Exception e){runOnUiThread(()->lib.message("Выбери изображение до 16 МБ"));}
            }).start();return;
        }
        if(request!=1||result!=RESULT_OK||data==null)return;
        Set<Uri> uris=new LinkedHashSet<>();
        if(data.getData()!=null)uris.add(data.getData());
        ClipData c=data.getClipData();
        if(c!=null)for(int i=0;i<c.getItemCount();i++)uris.add(c.getItemAt(i).getUri());
        lib.message("Читаю файлы…");
        new Thread(()->{
            ArrayList<JSONObject> batch=new ArrayList<>();
            for(Uri u:uris){
                if(u==null||!"content".equals(u.getScheme()))continue;
                try{getContentResolver().takePersistableUriPermission(u,Intent.FLAG_GRANT_READ_URI_PERMISSION);}catch(Exception ignored){}
                String title="Без названия",artist="На устройстве";
                try(Cursor cur=getContentResolver().query(u,new String[]{OpenableColumns.DISPLAY_NAME},null,null,null)){
                    if(cur!=null&&cur.moveToFirst())title=cur.getString(0).replaceFirst("[.][^.]+$","");
                }catch(Exception ignored){}
                android.media.MediaMetadataRetriever r=new android.media.MediaMetadataRetriever();
                try{
                    r.setDataSource(this,u);
                    String t=r.extractMetadata(android.media.MediaMetadataRetriever.METADATA_KEY_TITLE),a=r.extractMetadata(android.media.MediaMetadataRetriever.METADATA_KEY_ARTIST);
                    if(t!=null&&!t.trim().isEmpty())title=t;
                    if(a!=null&&!a.trim().isEmpty())artist=a;
                }catch(Exception ignored){}finally{try{r.release();}catch(Exception ignored){}}
                try{batch.add(new JSONObject().put("uri",u.toString()).put("title",title).put("artist",artist));}catch(Exception ignored){}
            }
            runOnUiThread(()->{
                int old=lib.songs.size();
                for(JSONObject song:batch)if(lib.find(song.optString("uri"))<0)lib.songs.add(song);
                if(lib.index<0&&!lib.songs.isEmpty())lib.index=0;
                lib.save();lib.message("Добавлено треков: "+(lib.songs.size()-old));
            });
        }).start();
    }
}

package app.luneko.mobile;
import android.content.*;
import android.net.Uri;
import java.util.*;
import org.json.*;

class Library {
    private static Library instance;
    static Library get(Context c){
        if(instance==null)instance=new Library(c.getApplicationContext());
        return instance;
    }
    final Context app;
    final Covers covers;
    boolean tempoAvailable=true;
    final SharedPreferences prefs;
    final ListeningTime listening;
    long persisted;
    JSONArray eq;
    String eqStatus="";
    final ArrayList<String> queue=new ArrayList<>();
    final ArrayList<JSONObject> songs = new ArrayList<>();
    Main view;
    Playback service;
    int index=-1, position, duration, revision;
    boolean playing, loading, onlyLikes, cloudError;
    float speed;
    String cover="";
    Library(Context c){
        app=c;covers=new Covers(c);
        prefs=c.getSharedPreferences("luneko",0);
        persisted=prefs.getLong("listeningMs",0);
        listening=new ListeningTime(persisted);
        try{eq=new JSONArray(prefs.getString("eq","[0,0,0,0,0]"));}catch(JSONException e){eq=new JSONArray();}
        try{
            JSONArray a=new JSONArray(prefs.getString("songs","[]"));
            for(int i=0;i<a.length();i++)songs.add(a.getJSONObject(i));
        }catch(JSONException ignored){}
        for(JSONObject song:songs)covers.register(song);
        if(!songs.isEmpty()) index=Math.max(0,Math.min(songs.size()-1,prefs.getInt("index",0)));
        position=prefs.getInt("position",0);
        speed=prefs.getFloat("speed",1);
    }
    void save(){
        for(JSONObject song:songs)covers.register(song);
        revision++;
        prefs.edit().putString("songs",new JSONArray(songs).toString()).apply();
        bookmark();update();MusicWidget.update(this);
    }
    // Keep an active long list in place when only a single like or cover changes.
    void saveRow(int i){
        JSONObject song=songs.get(i);
        covers.register(song);
        boolean ready=view!=null&&view.port!=null&&view.sent==revision;
        revision++;
        prefs.edit().putString("songs",new JSONArray(songs).toString()).apply();
        if(ready){
            view.sent=revision;
            view.web.evaluateJavascript("window.updateRow && updateRow("+i+","+song+")",null);
        }else update();
    }
    void bookmark(){prefs.edit().putInt("index",index).putInt("position",position).putFloat("speed",speed).putLong("listeningMs",listening.total).apply();}
    void countTime(){
        long before=listening.total/60000;
        listening.sample(android.os.SystemClock.elapsedRealtime(),position,playing);
        if(listening.total-persisted>=10000||before!=listening.total/60000){
            persisted=listening.total;prefs.edit().putLong("listeningMs",persisted).apply();
        }
        if(before!=listening.total/60000&&view!=null)view.refresh();
    }
    JSONObject current(){return index<0?null:songs.get(index);}
    boolean online(int i){return songs.get(i).optString("uri").startsWith("https://");}
    boolean valid(int i){return i>=0&&i<songs.size();}
    void like(int i){
        if(!valid(i))return;
        try{JSONObject s=songs.get(i);s.put("liked",!s.optBoolean("liked"));}catch(JSONException ignored){}
        if(service!=null&&onlyLikes&&service.blend.uri!=null&&!service.blend.matches(next(1,true))){
            service.blend.cancel();service.blend.attempted=false;
        }
        saveRow(i);
    }
    void remove(int i){
        if(!valid(i))return;
        if(i==index && service!=null)service.closePlayer();
        JSONObject old=songs.remove(i);
        queue.remove(old.optString("uri"));
        if(service!=null&&old.optString("uri").equals(service.blend.uri)){service.blend.cancel();service.blend.attempted=false;}
        if(i==index){cloudError=false;position=duration=0;cover="";index=Math.min(i,songs.size()-1);}
        else if(i<index)index--;
        save();
        String u=old.optString("uri");
        if(u.startsWith("content:"))try{app.getContentResolver().releasePersistableUriPermission(Uri.parse(u),Intent.FLAG_GRANT_READ_URI_PERMISSION);}catch(Exception ignored){}
    }
    int find(String uri){
        for(int i=0;i<songs.size();i++)if(uri.equals(songs.get(i).optString("uri")))return i;
        return -1;
    }
    int volume(){return prefs.getInt("volume",75);}
    boolean advance(){return prefs.getBoolean("advance",true);}
    int next(int dir){return next(dir,false);}
    int next(int dir,boolean withCloud){
        if(!queue.isEmpty()&&current()!=null){
            int from=queue.indexOf(current().optString("uri"));
            if(from<0)from=dir==1?-1:0;
            for(int n=1;n<=queue.size();n++){
                int idx=find(queue.get((from+dir*n+queue.size())%queue.size()));
                if(idx>=0)return idx;
            }
        }
        for(int n=1;n<=songs.size();n++){
            int i=(index+dir*n+songs.size())%songs.size();
            if((withCloud||!online(i))&&(!onlyLikes||songs.get(i).optBoolean("liked")))return i;
        }
        return -1;
    }
    void update(){if(view!=null)view.refresh();}
    void progress(){
        if(view!=null&&view.port!=null)
            view.web.evaluateJavascript("window.playbackTick && playbackTick("+index+","+position+")",null);
    }
    void message(String text){
        if(android.os.Looper.myLooper()!=android.os.Looper.getMainLooper()){
            new android.os.Handler(android.os.Looper.getMainLooper()).post(()->message(text));return;
        }
        android.widget.Toast.makeText(app,text,android.widget.Toast.LENGTH_SHORT).show();
    }
}

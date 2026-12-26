package app.luneko.mobile;
import android.app.*;
import android.content.*;
import android.net.Uri;
import android.media.*;
import android.media.session.*;
import android.os.*;
import android.graphics.*;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.util.concurrent.*;

public class Playback extends Service {
    Library lib;
    CloudPlayer cloud;
    final Blend blend=new Blend(this);
    final AudioDeviceCallback devices=new AudioDeviceCallback(){
        public void onAudioDevicesRemoved(AudioDeviceInfo[] gone){
            for(AudioDeviceInfo d:gone){
                if(!d.isSink())continue;
                switch(d.getType()){
                    case AudioDeviceInfo.TYPE_WIRED_HEADSET:case AudioDeviceInfo.TYPE_WIRED_HEADPHONES:
                    case AudioDeviceInfo.TYPE_USB_HEADSET:case AudioDeviceInfo.TYPE_BLUETOOTH_A2DP:
                    case AudioDeviceInfo.TYPE_BLE_HEADSET:case AudioDeviceInfo.TYPE_HEARING_AID:
                        unplugged();return;
                }
            }
        }
    };
    void unplugged(){
        if(!lib.prefs.getBoolean("unplug",true))return;
        if(!ready&&cloud==null&&lib.loading)closePlayer();
        else pause(false);
    }
    final Tone tone=new Tone();
    MediaPlayer player;
    MediaSession session;
    AudioManager audio;
    AudioFocusRequest focus;
    boolean ready,resume,foreground;
    Bitmap art,logo;
    Bitmap sentArt;
    int sentIndex=-2;
    boolean sentLive;
    final Handler timer=new Handler(Looper.getMainLooper());
    final ExecutorService worker=Executors.newSingleThreadExecutor();
    long saved;
    final Runnable tick=new Runnable(){
        public void run(){
            if(!lib.playing||!ready)return;
            lib.position=player.getCurrentPosition();lib.countTime();lib.progress();blend.check();
            if(SystemClock.elapsedRealtime()-saved>5000){lib.bookmark();saved=SystemClock.elapsedRealtime();}
            timer.postDelayed(this,500);
        }
    };
    final BroadcastReceiver unplug=new BroadcastReceiver(){
        public void onReceive(Context c,Intent i){unplugged();}
    };
    public IBinder onBind(Intent i){return null;}
    public void onCreate(){
        super.onCreate();
        lib=Library.get(this);lib.service=this;
        logo=Bitmap.createScaledBitmap(BitmapFactory.decodeResource(getResources(),R.drawable.luneko),256,256,true);
        session=new MediaSession(this,"Luneko");
        session.setCallback(new MediaSession.Callback(){
            public void onPlay(){if(ready||cloud!=null)play();}
            public void onPause(){if(!ready&&cloud==null&&lib.loading)closePlayer();else pause(false);}
            public void onSkipToNext(){skip(1);}
            public void onSkipToPrevious(){skip(-1);}
            public void onSeekTo(long ms){seek((int)ms);}
            public void onStop(){closePlayer();}
        });
        audio=getSystemService(AudioManager.class);
        audio.registerAudioDeviceCallback(devices,timer);
        focus=new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
            .setAudioAttributes(attrs()).setOnAudioFocusChangeListener(change->{
                if(change==AudioManager.AUDIOFOCUS_GAIN){if(resume)play();}
                else pause(change!=AudioManager.AUDIOFOCUS_LOSS);
            }).build();
        getSystemService(NotificationManager.class).createNotificationChannel(
            new NotificationChannel("music","Музыка",NotificationManager.IMPORTANCE_LOW));
        IntentFilter filter=new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY);
        if(Build.VERSION.SDK_INT>=33)registerReceiver(unplug,filter,Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(unplug,filter);
    }
    AudioAttributes attrs(){return new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build();}
    public int onStartCommand(Intent intent,int flags,int id){
        String op=intent==null?"":intent.getAction();
        if(op!=null&&op.startsWith("widget.")){
            if(lib.current()==null){stopSelf();return START_NOT_STICKY;}
            if(!foreground)promote();
            op=op.substring(7);
            if(!ready&&cloud==null){
                if("toggle".equals(op)){if(player!=null)closePlayer();else load(lib.index,false);}
                else skip("prev".equals(op)?-1:1);
                return START_NOT_STICKY;
            }
        }
        if("load".equals(op))load(lib.find(intent.getStringExtra("uri")),intent.getBooleanExtra("restart",false));
        else if("stop".equals(op))closePlayer();
        else if(!ready&&cloud==null){
            if(player==null)stopSelf();
            else if("toggle".equals(op))closePlayer();
            else if("prev".equals(op)||"next".equals(op))skip("prev".equals(op)?-1:1);
        }
        else if("toggle".equals(op)){if(lib.playing||lib.loading)pause(false);else play();}
        else if("prev".equals(op))skip(-1);
        else if("next".equals(op))skip(1);
        return START_NOT_STICKY;
    }
    void skip(int direction){
        int next=lib.next(direction,true);
        if(next>=0)load(next,true);else pause(false);
    }
    void load(int i,boolean restart){
        if(!lib.valid(i)){closePlayer();return;}
        boolean take=(blend.ready||blend.nextWeb!=null)&&blend.matches(i);
        CloudPlayer warmed=take?blend.nextWeb:null;
        MediaPlayer prepared=take?blend.next:null;
        int elapsed=take?blend.pos:0,length=take?blend.duration:0;
        boolean live=take&&blend.audible,requested=take&&blend.requested;
        if(take)blend.reset();
        CloudPlayer reuse=!take&&cloud!=null&&cloud.started&&cloud.port!=null&&lib.online(i)?cloud:null;
        if(reuse!=null){blend.cancel();cloud=null;}
        release();
        blend.attempted=false;
        lib.cloudError=false;
        if(restart||lib.index!=i||lib.online(i))lib.position=0;
        lib.index=i;lib.duration=0;lib.loading=true;lib.cover="";art=logo;lib.tempoAvailable=true;
        lib.bookmark();status();
        Uri uri=Uri.parse(lib.current().optString("uri"));
        if(lib.online(i)){
            audio.abandonAudioFocusRequest(focus);
            try{
                if(warmed!=null){
                    cloud=warmed;cloud.warming=false;cloud.wanted=true;cloud.started=live;
                    lib.tempoAvailable=cloud.supportsTempo;lib.duration=length;lib.position=elapsed;
                    volume();if(live){lib.playing=true;lib.loading=false;lib.countTime();status();}
                    else if(!requested)cloud.setPlaying(true);
                    else cloud.timer.postDelayed(cloud.timeout,20000);
                }else if(reuse!=null){cloud=reuse;cloud.change(uri.toString());}
                else cloud=new CloudPlayer(this,uri.toString(),false);
                lib.update();
                if(!lib.covers.sources.getOrDefault(uri.toString(),"").isEmpty())readArt();
                else {CloudPlayer target=cloud;int id=artRequest;timer.postDelayed(()->{if(cloud==target&&artRequest==id&&art==logo)readArt();},2400);}
            }
            catch(Exception e){lib.cloudError=true;closePlayer();}
            return;
        }
        MediaPlayer p=player=prepared!=null?prepared:new MediaPlayer();
        try{
            if(prepared==null)p.setAudioAttributes(attrs());
            p.setOnErrorListener((mp,a,b)->{if(player==mp)error();return true;});
            p.setOnCompletionListener(mp->{if(player==mp){lib.position=0;
                if(!lib.advance()){pause(false);seek(0);}
                
                else skip(1);}});
            p.setOnPreparedListener(mp->{
                if(player!=mp)return;
                ready=true;lib.loading=false;lib.duration=mp.getDuration();equalize();
                if(lib.position>0&&lib.position<lib.duration)mp.seekTo(lib.position);
                play();
            });
            if(prepared==null){p.setDataSource(this,uri);p.prepareAsync();}
            else{ready=true;lib.loading=false;lib.duration=length;lib.position=p.getCurrentPosition();equalize();play();}
            readArt();
        }catch(Exception e){error();}
    }
    volatile int artRequest;
    void readArt(){
        final int request=++artRequest;
        String uri=lib.current().optString("uri");
        worker.execute(()->{
            if(request!=artRequest)return;
            byte[] data=lib.covers.get(uri,true);
            if(data==null||request!=artRequest)return;
            Bitmap bitmap=Covers.decode(data,768);
            if(bitmap==null)return;
            String value="data:image/jpeg;base64,"+Base64.encodeToString(data,Base64.NO_WRAP);
            timer.post(()->{if(artRequest==request&&lib.current()!=null){art=bitmap;lib.cover=value;status();}});
        });
    }
    void error(){lib.message("Не удалось открыть трек. Проверь доступ к файлу.");closePlayer();}
    void play(){
        if(cloud!=null){if(!lib.playing)cloud.setPlaying(true);return;}
        if(!ready)return;
        resume=false;
        if(!foreground)promote();
        if(audio.requestAudioFocus(focus)!=AudioManager.AUDIOFOCUS_REQUEST_GRANTED){lib.message("Звук занят другим приложением");pause(false);return;}
        try{
            volume();player.start();lib.playing=true;lib.countTime();rate();
            timer.removeCallbacks(tick);timer.post(tick);
        }catch(Exception e){error();}
    }
    void equalize(){
        lib.eqStatus="";
        if(cloud!=null)cloud.equalize();
        else if(ready&&!tone.apply(player.getAudioSessionId(),lib.eq))lib.eqStatus="Эквалайзер недоступен для этого аудиовыхода";
    }
    void volume(){if(blend.audible){blend.levels();return;}if(cloud!=null)cloud.send("volume",lib.volume());
        if(ready){float v=lib.volume()/100f;player.setVolume(v,v);}
    }
    void rate(){
        if(cloud!=null){cloud.send("tempo",Math.round(lib.speed*100));status();return;}
        if(!ready||!lib.playing)return;
        try{player.setPlaybackParams(new PlaybackParams().setSpeed(lib.speed).setPitch(lib.speed));}
        catch(Exception e){lib.speed=1;lib.message("Этот файл не поддерживает смену скорости");}
        lib.bookmark();status();
    }
    void pause(boolean transientLoss){
        blend.cancel();blend.attempted=false;
        lib.listening.reset();
        if(cloud!=null){cloud.setPlaying(false);return;}
        if(!ready)return;
        if(lib.playing){player.pause();lib.position=player.getCurrentPosition();}
        resume=transientLoss&&(lib.playing||resume);lib.playing=false;
        if(!transientLoss)audio.abandonAudioFocusRequest(focus);
        timer.removeCallbacks(tick);lib.bookmark();status();
    }
    void seek(int ms){
        blend.cancel();blend.attempted=false;
        lib.listening.reset();
        if(cloud!=null){lib.position=Math.max(0,Math.min(ms,lib.duration));cloud.send("seek",lib.position);status();return;}
        if(!ready)return;
        lib.position=Math.max(0,Math.min(lib.duration,ms));player.seekTo(lib.position);lib.bookmark();status();
    }
    Notification.Action action(String key,int icon,String label){
        Intent i=new Intent(this,Playback.class).setAction(key);
        return new Notification.Action.Builder(icon,label,PendingIntent.getService(this,0,i,PendingIntent.FLAG_IMMUTABLE)).build();
    }
    Notification notification(){
        boolean live=lib.playing;
        PendingIntent open=PendingIntent.getActivity(this,0,new Intent(this,Main.class),PendingIntent.FLAG_IMMUTABLE);
        session.setSessionActivity(open);
        return new Notification.Builder(this,"music").setSmallIcon(R.drawable.wave).setContentTitle(lib.current().optString("title")).setContentText(lib.current().optString("artist"))
            .setVisibility(Notification.VISIBILITY_PUBLIC).setCategory(Notification.CATEGORY_TRANSPORT).setContentIntent(open).setLargeIcon(art).setOnlyAlertOnce(true)
            .addAction(action("prev",android.R.drawable.ic_media_previous,"Назад"))
            .addAction(action("toggle",live?android.R.drawable.ic_media_pause:android.R.drawable.ic_media_play,live?"Пауза":"Играть"))
            .addAction(action("next",android.R.drawable.ic_media_next,"Далее"))
            .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0,1,2))
            .setDeleteIntent(PendingIntent.getService(this,0,new Intent(this,Playback.class).setAction("stop"),PendingIntent.FLAG_IMMUTABLE)).build();
    }
    void promote(){startForeground(23,notification());foreground=true;}
    void status(){
        if(lib.current()==null)return;
        if(sentArt!=art||sentIndex!=lib.index||sentLive!=(lib.playing||lib.loading)){
            sentArt=art;sentIndex=lib.index;sentLive=lib.playing||lib.loading;
            MusicWidget.update(lib);
        }
        session.setActive(true);
        session.setMetadata(new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE,lib.current().optString("title"))
            .putString(MediaMetadata.METADATA_KEY_ARTIST,lib.current().optString("artist")).putLong(MediaMetadata.METADATA_KEY_DURATION,lib.duration)
            .putBitmap(MediaMetadata.METADATA_KEY_ART,art).putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART,art).build());
        session.setPlaybackState(new PlaybackState.Builder().setActions(PlaybackState.ACTION_PLAY|PlaybackState.ACTION_PAUSE|
            PlaybackState.ACTION_PLAY_PAUSE|PlaybackState.ACTION_SEEK_TO|PlaybackState.ACTION_SKIP_TO_NEXT|PlaybackState.ACTION_SKIP_TO_PREVIOUS|PlaybackState.ACTION_STOP)
            .setState(lib.loading?PlaybackState.STATE_BUFFERING:lib.playing?PlaybackState.STATE_PLAYING:PlaybackState.STATE_PAUSED,
                lib.position,lib.playing?(lib.online(lib.index)&&!lib.tempoAvailable?1f:lib.speed):0).build());
        if(lib.playing||lib.loading)promote();
        else{
            if(foreground){stopForeground(STOP_FOREGROUND_DETACH);foreground=false;}
            getSystemService(NotificationManager.class).notify(23,notification());
        }
        lib.update();
    }
    void release(){
        blend.cancel();
        tone.release();lib.listening.reset();lib.eqStatus="";
        artRequest++;art=null;
        if(cloud!=null){CloudPlayer old=cloud;cloud=null;old.destroy();}
        timer.removeCallbacks(tick);ready=resume=lib.playing=lib.loading=false;
        if(player!=null){player.release();player=null;}
    }
    void closePlayer(){
        release();audio.abandonAudioFocusRequest(focus);session.setActive(false);
        stopForeground(STOP_FOREGROUND_REMOVE);foreground=false;getSystemService(NotificationManager.class).cancel(23);lib.bookmark();lib.update();stopSelf();
    }
    public void onDestroy(){
        release();audio.abandonAudioFocusRequest(focus);unregisterReceiver(unplug);audio.unregisterAudioDeviceCallback(devices);
        session.release();worker.shutdownNow();lib.service=null;MusicWidget.update(lib);lib.bookmark();lib.update();super.onDestroy();
    }
}

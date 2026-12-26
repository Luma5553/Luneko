package app.luneko.mobile;
import android.media.*;
import android.net.Uri;
import android.os.*;
import org.json.*;

final class Blend {
    final Playback p;
    MediaPlayer next;
    CloudPlayer nextWeb;
    String uri;
    int pos,duration;
    boolean ready,requested,audible,attempted;
    long begin;
    float part;
    final Runnable ramp=new Runnable(){public void run(){
        if(!audible)return;
        long remaining=(long)((p.lib.duration-p.lib.position)/p.lib.speed);
        part=Math.min(1,(SystemClock.elapsedRealtime()-begin)/(float)Math.max(250,fadeMs));
        levels();
        if(part<1&&remaining>0)p.timer.postDelayed(this,nextWeb!=null?95:45);
    }};
    long fadeMs;
    Blend(Playback owner){p=owner;}
    boolean matches(int index){return p.lib.valid(index)&&uri!=null&&uri.equals(p.lib.songs.get(index).optString("uri"));}
    void check(){
        Library l=p.lib;
        if(!l.playing||!l.advance()||l.duration<10000||l.current().optString("uri").contains("/sets/"))return;
        int fade=l.prefs.getInt("fade",0)*1000;
        long left=(long)((l.duration-l.position)/l.speed);
        // Prepare one successor after playback has settled, even on a manual skip.
        // No playback is requested until the transition itself.
        if(left<=0)return;
        boolean early=l.prefs.getBoolean("preload",true);
        if(!early&&fade==0)return;
        if(left>Math.max(9000,fade+5000)&&(!early||l.position<5000))return;
        if(uri!=null&&left>fade)return;
        int i=l.next(1,true);
        if(uri!=null&&!matches(i)){cancel();attempted=false;}
        if(!l.valid(i)||i==l.index||l.online(i)!=l.online(l.index))return;
        if(!attempted&&uri==null){
            attempted=true;uri=l.songs.get(i).optString("uri");
            if(uri.contains("/sets/")){uri=null;return;}
            try{
                if(l.online(i))nextWeb=new CloudPlayer(p,uri,true);
                else{
                    MediaPlayer n=next=new MediaPlayer();
                    n.setAudioAttributes(p.attrs());n.setVolume(0,0);
                    n.setOnPreparedListener(mp->{if(next==mp){duration=mp.getDuration();ready=true;}});
                    n.setOnErrorListener((mp,a,b)->{if(next==mp)cancel();return true;});
                    n.setDataSource(p,Uri.parse(uri));n.prepareAsync();
                }
            }catch(Exception e){cancel();}
        }
        if(!ready||requested||fade==0||left>fade||duration<fade*2)return;
        requested=true;
        try{
            if(nextWeb!=null){nextWeb.wanted=true;nextWeb.send("play",0);}
            else{next.start();next.setPlaybackParams(new PlaybackParams().setSpeed(l.speed).setPitch(l.speed));startRamp();}
        }catch(Exception e){cancel();}
    }
    void startRamp(){
        if(audible)return;
        audible=true;begin=SystemClock.elapsedRealtime();
        fadeMs=(long)((p.lib.duration-p.lib.position)/p.lib.speed);
        ramp.run();
    }
    void event(CloudPlayer w,JSONArray data){
        if(w!=nextWeb)return;
        int n=data.optInt(1);
        switch(data.optString(0)){
            case "duration":duration=n;ready=n>0;w.timer.removeCallbacks(w.timeout);break;
            case "play":if(requested)startRamp();break;
            case "position":pos=n;break;
            case "error":case "end":cancel();break;
        }
    }
    void levels(){
        if(!audible)return;
        int v=p.lib.volume();
        if(nextWeb!=null&&p.cloud!=null){
            nextWeb.send("volume",Math.round(v*part));p.cloud.send("volume",Math.round(v*(1-part)));
        }else if(next!=null&&p.player!=null){
            float a=v*part/100f,b=v*(1-part)/100f;next.setVolume(a,a);p.player.setVolume(b,b);
        }
    }
    void reset(){
        p.timer.removeCallbacks(ramp);part=0;duration=pos=0;
        next=null;nextWeb=null;requested=audible=ready=false;uri=null;
    }
    void cancel(){
        if(next!=null)next.release();
        if(nextWeb!=null)nextWeb.destroy();
        boolean restore=audible;reset();
        if(restore)p.volume();
    }
}

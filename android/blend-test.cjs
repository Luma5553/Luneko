// Compile production Blend against a deterministic clock and silent test players.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process')
const java=process.env.JAVA_HOME||path.resolve('../droid-tools/jdk-17.0.21.1+2')
const dir=fs.mkdtempSync(path.resolve('../droid-tools/blend-test-'))
const doubles=`
class Uri {static String parse(String s){return s;}}
class SystemClock {static long now;static long elapsedRealtime(){return now;}}
class JSONArray {String op;int n;JSONArray(String s,int x){op=s;n=x;}int optInt(int i){return n;}String optString(int i){return op;}}
class MediaPlayer {
 float level;boolean live,closed;java.util.function.Consumer<MediaPlayer> prepared;
 void release(){closed=true;live=false;}void setAudioAttributes(int a){}void setVolume(float a,float b){level=a;}
 int getDuration(){return 40000;}void setOnPreparedListener(java.util.function.Consumer<MediaPlayer> c){prepared=c;}
 interface Error {boolean error(MediaPlayer p,int a,int b);}
 void setOnErrorListener(Error e){}void setDataSource(Playback p,String uri){}
 void prepareAsync(){prepared.accept(this);}void start(){live=true;}void setPlaybackParams(PlaybackParams params){}
}
class PlaybackParams{PlaybackParams setSpeed(float f){return this;}PlaybackParams setPitch(float f){return this;}}
class Timer {void removeCallbacks(Runnable r){}void postDelayed(Runnable r,long ms){}}
class CloudPlayer {
 boolean wanted,closed;int starts,level;Timer timer=new Timer();Runnable timeout;
 CloudPlayer(Playback p,String u,boolean w){}
 void send(String op,int n){if(op.equals("volume"))level=n;else if(op.equals("play"))starts++;}
 void destroy(){closed=true;}
}
class Playback {
 Timer timer=new Timer();Library lib=new Library();MediaPlayer player=new MediaPlayer();CloudPlayer cloud=new CloudPlayer(this,"",false);
 void volume(){cloud.level=lib.volume();player.level=lib.volume()/100f;}int attrs(){return 0;}
}
class Library {
 boolean playing=true,early=true,remote,advance=true;int duration=40000,index=0,position,fade=4;float speed=1;
 Library prefs=this;static class Song{String uri;Song(String s){uri=s;}String optString(String k){return uri;}}
 java.util.List<Song> songs=java.util.List.of(new Song("one"),new Song("two"));
 int next(int n,boolean cloud){return 1;}boolean valid(int i){return i>=0&&i<2;}boolean online(int i){return remote;}
 Song current(){return songs.get(0);}boolean advance(){return advance;}int volume(){return 80;}
 int getInt(String key,int fallback){return fade;}boolean getBoolean(String key,boolean fallback){return early;}
}
class BlendTest{
 public static void main(String[] args){
  Playback p=new Playback();Library l=p.lib;Blend b=new Blend(p);
  l.position=4000;b.check();assert b.next==null;
  l.position=5500;b.check();MediaPlayer n=b.next;assert b.ready&&!n.live;
  l.position=36000;b.check();assert n.live&&b.audible&&n.level==0;
  SystemClock.now+=2000;b.ramp.run();assert n.level==.4f&&p.player.level==.4f;
  b.cancel();assert n.closed&&p.player.level==.8f&&b.next==null;
  b=new Blend(p);l.early=false;l.fade=0;l.position=39800;b.check();assert b.next==null;
  l.early=true;b.check();assert b.ready&&!b.next.live;b.cancel();
  l.position=12000;l.remote=true;l.fade=3;l.speed=1.5f;b=new Blend(p);b.check();
  CloudPlayer w=b.nextWeb;b.event(w,new JSONArray("duration",50000));assert b.ready&&w.starts==0;
  l.position=35500;b.check();b.check();assert w.starts==1&&!b.audible;
  b.event(w,new JSONArray("play",0));SystemClock.now+=1500;b.ramp.run();assert w.level==40&&p.cloud.level==40;
  b.cancel();assert w.closed&&p.cloud.level==80;
  b=new Blend(p);l.advance=false;b.check();assert b.nextWeb==null;
  System.out.println("PASS preloading, local and widget ramps, speed, cancellation, disabled modes");
 }
}`
const file=path.join(dir,'Blend.java')
fs.writeFileSync(file,fs.readFileSync('src/Blend.java','utf8').replace(/^import .*$/gm,'')+doubles)
cp.execFileSync(path.join(java,'bin','javac'),['-d',dir,file],{stdio:'inherit'})
cp.execFileSync(path.join(java,'bin','java'),['-ea','-cp',dir,'app.luneko.mobile.BlendTest'],{stdio:'inherit'})

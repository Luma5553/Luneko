package app.luneko.mobile;

import android.content.Context;
import android.graphics.*;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.util.LruCache;
import java.io.*;
import java.net.*;
import java.util.concurrent.*;
import org.json.*;

final class Covers {
    final Context app;
    final ConcurrentMap<String,String> sources=new ConcurrentHashMap<>();
    final LruCache<String,byte[]> cache=new LruCache<String,byte[]>(8*1024*1024){
        protected int sizeOf(String k,byte[] v){return v.length+128;}
    };
    final Semaphore slots=new Semaphore(2);
    final ConcurrentMap<String,FutureTask<byte[]>> pending=new ConcurrentHashMap<>();
    Covers(Context c){app=c;}
    void register(JSONObject row){
        String key=row.optString("uri"),art=row.optString("art");
        if(valid(art))sources.put(key,art);else sources.putIfAbsent(key,"");
    }
    static boolean valid(String url){
        return url!=null&&url.length()<1500&&url.matches("https://[a-zA-Z0-9-]+[.]sndcdn[.]com/[a-zA-Z0-9_./%?&=+-]+");
    }
    static byte[] fetch(String url,int limit)throws Exception{
        HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();
        c.setInstanceFollowRedirects(false);c.setConnectTimeout(4000);c.setReadTimeout(5000);
        try{
            if(c.getResponseCode()!=200||c.getContentLength()>limit)return null;
            try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] chunk=new byte[8192];int n;
                while((n=in.read(chunk))!=-1){if(out.size()+n>limit)return null;out.write(chunk,0,n);}
                return out.toByteArray();
            }
        }finally{c.disconnect();}
    }
    static Bitmap decode(byte[] data,int size){
        if(data==null)return null;
        BitmapFactory.Options opts=new BitmapFactory.Options();opts.inJustDecodeBounds=true;
        BitmapFactory.decodeByteArray(data,0,data.length,opts);opts.inSampleSize=1;
        while(Math.max(opts.outWidth,opts.outHeight)/opts.inSampleSize>size)opts.inSampleSize*=2;
        opts.inJustDecodeBounds=false;
        return BitmapFactory.decodeByteArray(data,0,data.length,opts);
    }
    // Defer network and bitmap work until WebView reads the resource on its worker.
    InputStream stream(String uri,boolean full){
        return new InputStream(){
            ByteArrayInputStream input;
            private ByteArrayInputStream open(){
                if(input==null){
                    byte[] data=get(uri,full);
                    input=new ByteArrayInputStream(data==null?new byte[0]:data);
                }
                return input;
            }
            public int read(){return open().read();}
            public int read(byte[] b,int off,int len){return open().read(b,off,len);}
        };
    }
    byte[] get(String uri,boolean full){
        if(uri==null||!sources.containsKey(uri))return null;
        String request=uri+(full?"#full":"#thumb");
        FutureTask<byte[]> task=new FutureTask<>(()->readCover(uri,full));
        FutureTask<byte[]> prior=pending.putIfAbsent(request,task);
        try{
            if(prior!=null)return prior.get();
            task.run();return task.get();
        }catch(Exception e){return null;}
        finally{if(prior==null)pending.remove(request,task);}
    }
    private byte[] readCover(String uri,boolean full){
        String art=sources.get(uri);
        String key=(art.isEmpty()?uri:art)+(full?"#full":"#thumb");
        byte[] hit=cache.get(key);
        if(hit!=null)return hit;
        try{
            byte[] data;
            if(uri.startsWith("content://")){
                MediaMetadataRetriever r=new MediaMetadataRetriever();
                try{r.setDataSource(app,Uri.parse(uri));data=r.getEmbeddedPicture();}
                finally{r.release();}
            }else if(uri.startsWith("https://soundcloud.com/")){
                if(!full)slots.acquire();
                try{
                    if(art.isEmpty()){
                        byte[] meta=fetch("https://soundcloud.com/oembed?format=json&url="+Uri.encode(uri),131072);
                        if(meta==null)return null;
                        art=new JSONObject(new String(meta,"UTF-8")).optString("thumbnail_url");
                        if(!valid(art))return null;
                        sources.replace(uri,"",art);
                        key=art+(full?"#full":"#thumb");
                    }
                    if(!valid(art))return null;
                    String sized=full?art.replace("-large.","-t500x500."):art.replace("-t500x500.","-large.");
                    data=fetch(sized,4194304);
                    if(data==null&&!sized.equals(art))data=fetch(art,4194304);
                }finally{if(!full)slots.release();}
            }else return null;
            Bitmap b=decode(data,full?768:160);
            if(b==null)return null;
            ByteArrayOutputStream out=new ByteArrayOutputStream();
            b.compress(Bitmap.CompressFormat.JPEG,full?90:80,out);
            byte[] bytes=out.toByteArray();cache.put(key,bytes);return bytes;
        }catch(Exception ignored){return null;}
    }
}


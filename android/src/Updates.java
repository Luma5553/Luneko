package app.luneko.mobile;
import android.content.*;
import android.content.pm.*;
import android.app.*;
import android.os.*;
import android.net.Uri;
import java.io.*;
import java.util.*;
import java.net.*;
import org.json.*;

public class Updates extends Activity {
    static volatile boolean busy;
    static MobileRelease latest()throws Exception{
        byte[] json=Covers.fetch(MobileRelease.MANIFEST,8192);
        if(json==null){
            byte[] api=Covers.fetch("https://api.github.com/repos/"+MobileRelease.REPO+"/contents/android/latest.json?ref=main",32768);
            if(api==null)throw new IOException();
            json=Base64.getMimeDecoder().decode(new JSONObject(new String(api,"UTF-8")).getString("content"));
        }
        JSONObject info=new JSONObject(new String(json,"UTF-8"));
        return new MobileRelease(info.getString("package"),info.getInt("versionCode"),info.getString("versionName"),info.getString("sha256"));
    }
    static void check(Main m){
        if(busy)return;
        busy=true;m.lib.message("Проверяю релизы Luneko…");
        new Thread(()->{
            try{
                PackageManager pm=m.getPackageManager();
                PackageInfo installed=pm.getPackageInfo(m.getPackageName(),PackageManager.GET_SIGNATURES);
                MobileRelease release=latest();
                if(release.code<=installed.versionCode){m.lib.message("У тебя актуальная версия Luneko для Android");return;}
                String url=release.url;
                m.lib.message("Загружаю Luneko "+release.version+" для Android…");
                File file=new File(m.getCacheDir(),"luneko-update.apk");
                try{
                    if(file.exists()&&!file.delete())throw new IOException();
                    for(int i=0;i<5;i++){
                        URL target=new URL(url);
                        if(!"https".equals(target.getProtocol())||!Arrays.asList("github.com","release-assets.githubusercontent.com","objects.githubusercontent.com").contains(target.getHost()))throw new IOException();
                        HttpURLConnection c=(HttpURLConnection)target.openConnection();
                        c.setInstanceFollowRedirects(false);c.setConnectTimeout(7000);c.setReadTimeout(18000);
                        try{
                            int code=c.getResponseCode();
                            if(code>=300&&code<400){url=c.getHeaderField("Location");continue;}
                            if(code!=200)throw new IOException();
                            try(InputStream in=c.getInputStream();FileOutputStream out=new FileOutputStream(file)){copy(in,out);}
                            break;
                        }finally{c.disconnect();}
                    }
                    if(!file.isFile()||!release.matches(file))throw new IOException("digest");
                    PackageInfo apk=pm.getPackageArchiveInfo(file.getPath(),PackageManager.GET_SIGNATURES);
                    if(apk==null||!installed.packageName.equals(apk.packageName)||apk.versionCode!=release.code||!release.version.equals(apk.versionName)||
                       apk.signatures==null||apk.signatures.length==0||!Arrays.equals(apk.signatures,installed.signatures))
                        throw new IOException("signature");
                    if(!pm.canRequestPackageInstalls()){
                        m.runOnUiThread(()->{
                            if(m.isDestroyed())return;
                            m.lib.message("Разреши установку для Luneko и повтори обновление");
                            m.startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+m.getPackageName())));
                        });return;
                    }
                    PackageInstaller installer=pm.getPackageInstaller();
                    PackageInstaller.SessionParams params=new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                    params.setAppPackageName(installed.packageName);
                    int id=installer.createSession(params);
                    try(PackageInstaller.Session session=installer.openSession(id)){
                        try(InputStream in=new FileInputStream(file);OutputStream out=session.openWrite("base.apk",0,file.length())){copy(in,out);session.fsync(out);}
                        PendingIntent callback=PendingIntent.getActivity(m,id,new Intent(m,Updates.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),PendingIntent.FLAG_UPDATE_CURRENT|(Build.VERSION.SDK_INT>=31?PendingIntent.FLAG_MUTABLE:0));
                        session.commit(callback.getIntentSender());
                    }catch(Exception e){installer.abandonSession(id);throw e;}
                }finally{file.delete();}
            }catch(Exception e){m.lib.message("digest".equals(e.getMessage())?"Установка отменена: контрольная сумма APK не совпала":"signature".equals(e.getMessage())?"Установка отменена: пакет или подпись не совпадают":"Не удалось получить обновление с GitHub");}
            finally{busy=false;}
        }).start();
    }
    static void copy(InputStream in,OutputStream out)throws IOException{
        int size=0,n;byte[] buf=new byte[32768];
        while((n=in.read(buf))!=-1){size+=n;if(size>64000000)throw new IOException();out.write(buf,0,n);}
    }
    public void onCreate(Bundle b){
        super.onCreate(b);
        int status=getIntent().getIntExtra(PackageInstaller.EXTRA_STATUS,-1);
        if(status==PackageInstaller.STATUS_PENDING_USER_ACTION){
            Intent intent=getIntent().getParcelableExtra(Intent.EXTRA_INTENT);
            if(intent!=null)startActivity(intent);
        }else if(status!=PackageInstaller.STATUS_SUCCESS)Library.get(this).message("Обновление не установлено");
        finish();
    }
}



package app.luneko.mobile;

import java.io.*;
import java.security.MessageDigest;
import java.util.Locale;

final class MobileRelease {
    static final String REPO="Luma5553/Luneko";
    static final String MANIFEST="https://raw.githubusercontent.com/"+REPO+"/main/android/latest.json";
    final int code;
    final String version,sha256,url;
    MobileRelease(String app,int code,String version,String digest)throws IOException{
        if(!"app.luneko.mobile".equals(app)||code<=0||!version.matches("[0-9]{1,3}[.][0-9]{1,3}[.][0-9]{1,3}(-alpha)?")
           ||!digest.matches("[a-f0-9]{64}"))throw new IOException("manifest");
        this.code=code;this.version=version;sha256=digest;
        url="https://github.com/"+REPO+"/releases/download/android-v"+version+"/Luneko-Android-"+version+".apk";
    }
    boolean matches(File file)throws Exception{
        MessageDigest sha=MessageDigest.getInstance("SHA-256");
        try(InputStream in=new FileInputStream(file)){
            byte[] buf=new byte[32768];
            for(int n;(n=in.read(buf))!=-1;)sha.update(buf,0,n);
        }
        StringBuilder hex=new StringBuilder();
        for(byte b:sha.digest())hex.append(String.format(Locale.ROOT,"%02x",b&255));
        return sha256.contentEquals(hex);
    }
}

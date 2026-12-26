package app.luneko.mobile;
import java.io.*;
public class ReleaseTest{
    public static void main(String[] args)throws Exception{
        MobileRelease r=new MobileRelease("app.luneko.mobile",9,"0.2.1-alpha",args[1]);
        if(!r.url.equals("https://github.com/Luma5553/Luneko/releases/download/android-v0.2.1-alpha/Luneko-Android-0.2.1-alpha.apk")
            ||!r.matches(new File(args[0]))||r.matches(new File("AndroidManifest.xml")))throw new AssertionError();
        for(String invalid:new String[]{"v2.1.3","../desktop","2.1.3.zip","0.2.1-alpha/other"}){
            try{new MobileRelease("app.luneko.mobile",9,invalid,args[1]);throw new AssertionError();}
            catch(IOException expected){}
        }
        try{new MobileRelease("desktop",9,"0.2.1-alpha",args[1]);throw new AssertionError();}
        catch(IOException expected){}
        System.out.println("PASS Android channel, release URL, package and APK digest");
    }
}

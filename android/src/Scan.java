package app.luneko.mobile;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.hardware.Camera;
import android.os.Bundle;
import android.view.*;
import android.widget.*;
import com.google.zxing.*;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.qrcode.QRCodeReader;

@SuppressWarnings("deprecation")
public class Scan extends Activity implements SurfaceHolder.Callback {
    SurfaceView screen;
    Camera camera;
    long last;
    final java.util.concurrent.ExecutorService worker=java.util.concurrent.Executors.newSingleThreadExecutor();
    volatile boolean decoding;
    final QRCodeReader reader=new QRCodeReader();
    public void onCreate(Bundle b){
        super.onCreate(b);
        if(checkSelfPermission("android.permission.CAMERA")!=PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[]{"android.permission.CAMERA"},1);
        else showCamera();
    }
    public void onRequestPermissionsResult(int n,String[] p,int[] r){
        if(r.length==0||r[0]!=PackageManager.PERMISSION_GRANTED){finish();return;}
        showCamera();
    }
    void showCamera(){
        LinearLayout l=new LinearLayout(this);l.setOrientation(LinearLayout.VERTICAL);
        screen=new SurfaceView(this);screen.getHolder().addCallback(this);
        l.addView(screen,new LinearLayout.LayoutParams(-1,0,1));
        Button back=new Button(this);back.setText("Наведи на QR из Luneko для ПК · Отмена");back.setOnClickListener(v->finish());l.addView(back);setContentView(l);
    }
    public void surfaceCreated(SurfaceHolder h){open(h);}
    public void surfaceChanged(SurfaceHolder h,int f,int w,int v){}
    public void surfaceDestroyed(SurfaceHolder h){release();}
    public void onPause(){release();super.onPause();}
    public void onDestroy(){worker.shutdownNow();super.onDestroy();}
    public void onResume(){super.onResume();if(screen!=null&&screen.getHolder().getSurface().isValid())open(screen.getHolder());}
    void release(){if(camera!=null){camera.setPreviewCallback(null);camera.release();camera=null;}}
    void open(SurfaceHolder h){
        if(camera!=null)return;
        try{
            camera=Camera.open();Camera.Parameters params=camera.getParameters();
            if(params.getSupportedFocusModes().contains("continuous-picture"))params.setFocusMode("continuous-picture");
            camera.setParameters(params);Camera.Size size=params.getPreviewSize();
            Camera.CameraInfo info=new Camera.CameraInfo();Camera.getCameraInfo(0,info);
            camera.setDisplayOrientation((info.orientation+360-90*getWindowManager().getDefaultDisplay().getRotation())%360);
            camera.setPreviewDisplay(h);
            camera.setPreviewCallback((data,c)->{
                long now=android.os.SystemClock.elapsedRealtime();
                if(decoding||now-last<260||data==null||isFinishing()||c!=camera)return;
                last=now;decoding=true;
                byte[] luminance=java.util.Arrays.copyOf(data,size.width*size.height);
                worker.execute(()->{
                try{
                    PlanarYUVLuminanceSource src=new PlanarYUVLuminanceSource(luminance,size.width,size.height,0,0,size.width,size.height,false);
                    String text=reader.decode(new BinaryBitmap(new HybridBinarizer(src))).getText();
                    if(text.startsWith("LNK1:")&&text.length()<110){
                        runOnUiThread(()->{
                            if(camera!=c||isFinishing())return;
                            setResult(RESULT_OK,new Intent().putExtra("payload",text));finish();
                        });
                    }
                }catch(Exception ignored){}finally{reader.reset();decoding=false;}
                });
            });
            camera.startPreview();
        }catch(Exception e){release();Toast.makeText(this,"Не удалось открыть камеру",Toast.LENGTH_SHORT).show();finish();}
    }
}

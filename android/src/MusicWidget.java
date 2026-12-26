package app.luneko.mobile;
import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.graphics.Bitmap;
import android.widget.RemoteViews;

public class MusicWidget extends AppWidgetProvider {
    public void onUpdate(Context c,AppWidgetManager manager,int[] ids){update(Library.get(c));}
    static void update(Library l){
        try{render(l);}catch(RuntimeException ignored){} // The launcher may be restarting.
    }
    private static void render(Library l){
        Context c=l.app;
        AppWidgetManager manager=AppWidgetManager.getInstance(c);
        if(manager==null)return;
        int[] ids=manager.getAppWidgetIds(new ComponentName(c,MusicWidget.class));
        if(ids.length==0)return;
        RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.music);
        PendingIntent open=PendingIntent.getActivity(c,0,new Intent(c,Main.class),PendingIntent.FLAG_IMMUTABLE);
        for(int id:new int[]{R.id.title,R.id.artist,R.id.picture,R.id.cat})v.setOnClickPendingIntent(id,open);
        if(l.current()!=null){
            v.setTextViewText(R.id.title,l.current().optString("title"));
            v.setTextViewText(R.id.artist,l.current().optString("artist"));
            if(l.service!=null&&l.service.art!=null)
                v.setImageViewBitmap(R.id.picture,Bitmap.createScaledBitmap(l.service.art,192,192,true));
        }
        v.setImageViewResource(R.id.toggle,l.playing||l.loading?android.R.drawable.ic_media_pause:android.R.drawable.ic_media_play);
        int[] buttons={R.id.prev,R.id.toggle,R.id.next};
        String[] commands={"prev","toggle","next"};
        for(int i=0;i<3;i++){
            Intent action=new Intent(c,Playback.class).setAction("widget."+commands[i]);
            v.setOnClickPendingIntent(buttons[i],l.current()==null?open:PendingIntent.getForegroundService(c,20+i,action,PendingIntent.FLAG_IMMUTABLE));
        }
        manager.updateAppWidget(ids,v);
    }
}

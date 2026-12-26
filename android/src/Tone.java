package app.luneko.mobile;
import android.media.audiofx.Equalizer;
import org.json.*;

final class Tone {
    private static final int[] HZ={80,250,1000,4000,12000};
    Equalizer effect;
    boolean apply(int session,JSONArray values){
        try{
            boolean enabled=false;
            for(int i=0;i<5;i++)enabled|=values.optInt(i)!=0;
            if(!enabled){release();return true;}
            if(session<=0)return false;
            if(effect==null)effect=new Equalizer(0,session);
            short[] range=effect.getBandLevelRange();
            if(!effect.hasControl()||effect.getNumberOfBands()==0){release();return false;}
            for(short i=0;i<effect.getNumberOfBands();i++){
                double hz=effect.getCenterFreq(i)/1000d;
                int j=0;
                while(j<4&&hz>Math.sqrt(HZ[j]*HZ[j+1]))j++;
                short gain=(short)Math.max(range[0],Math.min(range[1],values.optInt(j)*100));
                effect.setBandLevel(i,gain);
            }
            if(effect.setEnabled(true)!=0){release();return false;}
            return true;
        }catch(RuntimeException e){release();return false;}
    }
    void release(){
        if(effect!=null){try{effect.release();}catch(RuntimeException ignored){}effect=null;}
    }
}

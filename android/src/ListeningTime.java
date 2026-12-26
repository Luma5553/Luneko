package app.luneko.mobile;

// Count elapsed wall time only between consecutive, advancing playback samples.
final class ListeningTime {
    long total, previous=-1;
    int position;
    ListeningTime(long saved){total=saved;}
    void reset(){previous=-1;}
    void sample(long now,int pos,boolean playing){
        if(!playing){reset();return;}
        long delta=now-previous;
        int progress=pos-position;
        if(previous>=0&&delta>0&&delta<=5000&&progress>0&&progress<=2*delta+300)
            total+=Math.min(delta,progress*2L);
        position=pos;
        previous=now;
    }
}

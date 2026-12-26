package app.luneko.mobile;
public class TimeTest {
    public static void main(String[] args) {
        ListeningTime timer=new ListeningTime(0);
        for(int i=0;i<=600;i++)timer.sample(i*500,i*250,true);
        if(timer.total!=300000)throw new AssertionError("slow");
        timer.sample(300500,249000,true);
        timer.sample(301000,249000,true);
        timer.sample(320000,249000,false);
        timer.sample(330000,249000,true);
        if(timer.total!=300000)throw new AssertionError("paused, stalled or seek");
        timer.sample(330500,249750,true);
        if(timer.total!=300500)throw new AssertionError("fast");
        timer.reset();timer.sample(340000,1000,true);
        if(timer.total!=300500)throw new AssertionError("reset");
        System.out.println("PASS listening clock");
    }
}

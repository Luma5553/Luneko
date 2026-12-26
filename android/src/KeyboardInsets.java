package app.luneko.mobile;

import android.view.*;
import android.graphics.Insets;
import java.util.List;

// Android 11+ dispatches the final insets before the keyboard starts moving.
// Defer those bounds until the animation completes, using the intermediate ones.
final class KeyboardInsets extends WindowInsetsAnimation.Callback {
    final View root;
    int running;
    WindowInsets pending;
    private KeyboardInsets(View root){
        super(DISPATCH_MODE_STOP);
        this.root=root;
    }
    static void install(Window window, View root){
        window.setDecorFitsSystemWindows(false);
        KeyboardInsets motion=new KeyboardInsets(root);
        root.setWindowInsetsAnimationCallback(motion);
        root.setOnApplyWindowInsetsListener((v,w)->{
            motion.pending=w;
            if(motion.running==0)motion.apply(w);
            return WindowInsets.CONSUMED;
        });
    }
    void apply(WindowInsets w){
        Insets a=w.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
        root.setPadding(a.left,a.top,a.right,a.bottom);
    }
    public void onPrepare(WindowInsetsAnimation a){
        if((a.getTypeMask()&WindowInsets.Type.ime())!=0)running++;
    }
    public WindowInsets onProgress(WindowInsets w,List<WindowInsetsAnimation> animations){
        if(running>0)apply(w);
        return w;
    }
    public void onEnd(WindowInsetsAnimation a){
        if((a.getTypeMask()&WindowInsets.Type.ime())!=0){
            running=Math.max(0,running-1);
            if(running==0&&pending!=null)apply(pending);
        }
    }
}

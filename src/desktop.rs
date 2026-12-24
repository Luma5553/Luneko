// Query Windows presentation state and sample the local wallpaper, never the screen.
use std::ffi::c_void;
#[repr(C)]
struct Startup {
    version: u32,
    callback: *const c_void,
    background: i32,
    codecs: i32,
}
#[link(name = "shell32")]
unsafe extern "system" {
    fn SHQueryUserNotificationState(state: *mut i32) -> i32;
}
#[link(name = "user32")]
unsafe extern "system" {
    fn SystemParametersInfoW(action: u32, length: u32, data: *mut u16, flags: u32) -> i32;
    fn GetSysColor(index: i32) -> u32;
    fn GetForegroundWindow() -> isize;
    fn GetShellWindow() -> isize;
    fn GetWindowRect(hwnd:isize,rect:*mut Rect) -> i32;
    fn GetWindowThreadProcessId(hwnd:isize,pid:*mut u32) -> u32;
    fn MonitorFromWindow(hwnd:isize,flags:u32) -> isize;
    fn GetMonitorInfoW(handle:isize,info:*mut MonitorInfo) -> i32;
    fn GetClassNameW(hwnd:isize,name:*mut u16,size:i32) -> i32;
}
#[link(name = "gdiplus")]
unsafe extern "system" {
    fn GdiplusStartup(token: *mut usize, input: *const Startup, output: *mut c_void) -> i32;
    fn GdiplusShutdown(token: usize);
    fn GdipCreateBitmapFromFile(path: *const u16, bitmap: *mut *mut c_void) -> i32;
    fn GdipGetImageWidth(bitmap: *mut c_void, width: *mut u32) -> i32;
    fn GdipGetImageHeight(bitmap: *mut c_void, height: *mut u32) -> i32;
    fn GdipBitmapGetPixel(bitmap: *mut c_void, x: i32, y: i32, color: *mut u32) -> i32;
    fn GdipDisposeImage(bitmap: *mut c_void) -> i32;
}

#[repr(C)]
#[derive(Default,PartialEq)]
struct Rect { left:i32,top:i32,right:i32,bottom:i32 }
#[repr(C)]
#[derive(Default)]
struct MonitorInfo { size:u32,monitor:Rect,work:Rect,flags:u32 }
pub fn gaming() -> bool {
    let mut state = 0;
    unsafe {
        let hwnd=GetForegroundWindow();
        let mut pid=0;
        if hwnd==0 || hwnd==GetShellWindow() || GetWindowThreadProcessId(hwnd,&mut pid)==0 || pid==std::process::id(){return false}
        if SHQueryUserNotificationState(&mut state)==0 && state==3{return true}
        // Borderless games also cover a whole monitor. Ignore the Windows desktop.
        let mut class=[0u16;128];
        let length=GetClassNameW(hwnd,class.as_mut_ptr(),128) as usize;
        if matches!(String::from_utf16_lossy(&class[..length]).as_str(),"Progman"|"WorkerW"|"Shell_TrayWnd"){return false}
        let mut rect=Rect::default();
        let mut info=MonitorInfo{size:std::mem::size_of::<MonitorInfo>() as u32,..Default::default()};
        GetWindowRect(hwnd,&mut rect)!=0 && GetMonitorInfoW(MonitorFromWindow(hwnd,0),&mut info)!=0 && rect==info.monitor
    }
}

pub fn wallpaper() -> u32 {
    let mut path = [0u16; 1024];
    let mut token = 0;
    let input = Startup { version:1,callback:std::ptr::null(),background:0,codecs:0 };
    let mut sum = [0u32;3];
    let mut count=0;
    unsafe {
        let c=GetSysColor(1);
        let fallback=(c&255)<<16 | c&0xff00 | (c>>16)&255;
        if SystemParametersInfoW(0x73,path.len() as u32,path.as_mut_ptr(),0)==0 ||
           path[1]!=58 || !path.contains(&0) ||
           GdiplusStartup(&mut token,&input,std::ptr::null_mut())!=0 {return fallback}
        let mut bmp=std::ptr::null_mut();
        if GdipCreateBitmapFromFile(path.as_ptr(),&mut bmp)==0 {
            let (mut w,mut h)=(0,0);
            if GdipGetImageWidth(bmp,&mut w)==0 && GdipGetImageHeight(bmp,&mut h)==0 && w>0 && h>0 {
                for j in 0..6 {
                    for i in 0..10 {
                        let mut pixel=0;
                        if GdipBitmapGetPixel(bmp, (w as f64*(i as f64+0.5)/10.) as i32,(h as f64*(j as f64+0.5)/6.) as i32,&mut pixel)==0 {
                            for (n,v) in sum.iter_mut().enumerate(){*v+=(pixel>>(n*8))&255;}
                            count+=1;
                        }
                    }
                }
            }
            GdipDisposeImage(bmp);
        }
        GdiplusShutdown(token);
        if count==0 {return fallback}
    }
    (sum[0]/count) | ((sum[1]/count)<<8) | ((sum[2]/count)<<16)
}

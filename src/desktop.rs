#[link(name = "shell32")]
unsafe extern "system" {
    fn SHQueryUserNotificationState(state: *mut i32) -> i32;
}
#[link(name = "user32")]
unsafe extern "system" {
    fn GetForegroundWindow() -> isize;
    fn GetShellWindow() -> isize;
    fn GetWindowRect(hwnd:isize,rect:*mut Rect) -> i32;
    fn GetWindowThreadProcessId(hwnd:isize,pid:*mut u32) -> u32;
    fn MonitorFromWindow(hwnd:isize,flags:u32) -> isize;
    fn GetMonitorInfoW(handle:isize,info:*mut MonitorInfo) -> i32;
    fn GetClassNameW(hwnd:isize,name:*mut u16,size:i32) -> i32;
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

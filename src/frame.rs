use tao::{platform::windows::WindowExtWindows, window::Window};

#[repr(C)]
#[derive(Default)]
struct Point {
    x: i32,
    y: i32,
}

#[link(name = "user32")]
unsafe extern "system" {
    fn GetCursorPos(point: *mut Point) -> i32;
    fn ReleaseCapture() -> i32;
    fn PostMessageW(hwnd: isize, msg: u32, wparam: usize, lparam: isize) -> i32;
    fn SetWindowRgn(hwnd: isize, region: isize, redraw: i32) -> i32;
    fn GetAsyncKeyState(key: i32) -> i16;
}
#[link(name = "gdi32")]
unsafe extern "system" {
    fn CreateRoundRectRgn(x: i32, y: i32, right: i32, bottom: i32, w: i32, h: i32) -> isize;
    fn DeleteObject(object: isize) -> i32;
}
#[link(name = "dwmapi")]
unsafe extern "system" {
    fn DwmSetWindowAttribute(hwnd: isize, attr: u32, value: *const u32, size: u32) -> i32;
}
fn packed(p: Point) -> isize {
    ((p.x as u16 as u32) | ((p.y as u16 as u32) << 16)) as isize
}

pub fn drag(window: &Window) {
    // WM_NCLBUTTONDOWN takes two signed 16-bit screen coordinates by value.
    // Avoid starting a move after a quick release while IPC was in flight.
    let mut p = Point::default();
    unsafe {
        if GetAsyncKeyState(1) >= 0 || GetCursorPos(&mut p) == 0 {
            return;
        }
        ReleaseCapture();
        PostMessageW(window.hwnd(), 0x00a1, 2, packed(p));
    }
}
thread_local!{static RADIUS:std::cell::Cell<i32>=const{std::cell::Cell::new(27)};}
pub fn radius(v:i32){RADIUS.set(v)}
pub fn shape(window: &Window, mini: bool) {
    let size = window.outer_size();
    if size.width < 2 || size.height < 2 {
        return;
    }
    let hwnd = window.hwnd();
    if !mini && window.fullscreen().is_some() {
        unsafe {
            SetWindowRgn(hwnd, 0, 1);
        }
        return;
    }
    let diameter = if mini {
        (2. * RADIUS.get() as f64 * window.scale_factor()).round() as i32
    } else {
        (60. * window.scale_factor()).round() as i32
    };
    unsafe {
        // DWMWA_BORDER_COLOR = DWMWA_COLOR_NONE. Older Windows ignores it.
        DwmSetWindowAttribute(hwnd, 34, &0xfffffffe, 4);
        DwmSetWindowAttribute(hwnd, 33, &1, 4);
        let region = CreateRoundRectRgn(
            0,
            0,
            size.width as i32 + 1,
            size.height as i32 + 1,
            diameter,
            diameter,
        );
        // Windows assumes ownership on success.
        if region != 0 && SetWindowRgn(hwnd, region, 1) == 0 {
            DeleteObject(region);
        }
    }
}

#[test]
fn signed_monitor_coordinates() {
    for (x, y) in [(-1456, 93), (207, -887), (-101, -202), (1439, 1080)] {
        let n = packed(Point { x, y });
        assert_eq!((n as i16 as i32, (n >> 16) as i16 as i32), (x, y));
    }
}

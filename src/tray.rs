use std::cell::{Cell, OnceCell};
use tao::{event_loop::EventLoopProxy, platform::windows::WindowExtWindows, window::Window};
use windows_sys::{
    Win32::{
        Foundation::{HWND, POINT},
        System::LibraryLoader::GetModuleHandleW,
        UI::{Shell::*, WindowsAndMessaging::*},
    },
    core::w,
};
const CALLBACK: u32 = WM_APP + 174;
thread_local! {
    static EVENTS:OnceCell<EventLoopProxy<String>>=const{OnceCell::new()};
    static TASKBAR:Cell<u32>=const{Cell::new(0)};
    static RESTART:Cell<u32>=const{Cell::new(0)};
    static ACTIVE:Cell<bool>=const{Cell::new(false)};
}
fn send(s: &str) {
    EVENTS.with(|slot| {
        if let Some(bus) = slot.get() {
            let _ = bus.send_event(s.to_string());
        }
    });
}
fn notify(hwnd: HWND, command: u32) -> bool {
    let mut data = NOTIFYICONDATAW::default();
    data.cbSize = std::mem::size_of_val(&data) as u32;
    data.hWnd = hwnd;
    data.uID = 1;
    data.uFlags = NIF_ICON | NIF_MESSAGE | NIF_TIP;
    data.uCallbackMessage = CALLBACK;
    for (d, c) in data
        .szTip
        .iter_mut()
        .zip("Luneko · Открыть плеер".encode_utf16())
    {
        *d = c;
    }
    unsafe {
        data.hIcon = LoadIconW(GetModuleHandleW(std::ptr::null()), 1usize as _);
        if data.hIcon.is_null() {
            data.hIcon = LoadIconW(std::ptr::null_mut(), IDI_APPLICATION);
        }
        Shell_NotifyIconW(command, &data) != 0
    }
}
pub fn install(window: &Window, events: EventLoopProxy<String>) -> bool {
    EVENTS.with(|s| {
        let _ = s.set(events);
    });
    unsafe {
        TASKBAR.set(RegisterWindowMessageW(w!("TaskbarButtonCreated")));
        RESTART.set(RegisterWindowMessageW(w!("TaskbarCreated")));
        SetWindowSubclass(window.hwnd() as _, Some(callback), CALLBACK as usize, 0) != 0
    }
}
pub fn show(window: &Window) -> bool {
    let ok = notify(window.hwnd() as _, NIM_ADD) || notify(window.hwnd() as _, NIM_MODIFY);
    ACTIVE.set(ok);
    ok
}
pub fn remove(window: &Window) {
    if ACTIVE.replace(false) {
        notify(window.hwnd() as _, NIM_DELETE);
    }
}
unsafe extern "system" fn callback(
    hwnd: HWND,
    msg: u32,
    wp: usize,
    lp: isize,
    _id: usize,
    _data: usize,
) -> isize {
    if msg!=0 && msg==TASKBAR.get(){crate::thumbnail::attach(hwnd);}
    if msg==WM_COMMAND && (wp>>16)==6144 && (810..813).contains(&(wp&65535)) {
        send(["step(-1)","toggle()","step(1)"][(wp&65535)-810]);
        return 0;
    }
    if msg == WM_HOTKEY && (710..715).contains(&wp) {
        send(ACTIONS[wp - 710]);
        return 0;
    }
    if msg == CALLBACK && wp == 1 {
        match lp as u32 {
            WM_LBUTTONUP | WM_LBUTTONDBLCLK => send("window:restore"),
            WM_RBUTTONUP => unsafe {
                let menu = CreatePopupMenu();
                if menu.is_null() {
                    return 0;
                }
                AppendMenuW(menu, MF_STRING, 1, w!("Открыть Luneko"));
                AppendMenuW(menu, MF_STRING, 5, w!("Предыдущий трек"));
                AppendMenuW(menu, MF_STRING, 2, w!("Играть / пауза"));
                AppendMenuW(menu, MF_STRING, 3, w!("Следующий трек"));
                AppendMenuW(menu, MF_SEPARATOR, 0, std::ptr::null());
                AppendMenuW(menu, MF_STRING, 4, w!("Выйти"));
                let mut p = POINT::default();
                GetCursorPos(&mut p);
                SetForegroundWindow(hwnd);
                let pick = TrackPopupMenu(
                    menu,
                    TPM_RETURNCMD | TPM_RIGHTBUTTON,
                    p.x,
                    p.y,
                    0,
                    hwnd,
                    std::ptr::null(),
                );
                DestroyMenu(menu);
                PostMessageW(hwnd, WM_NULL, 0, 0);
                match pick {
                    1 => send("window:restore"),
                    5 => send("step(-1)"),
                    2 => send("toggle()"),
                    3 => send("step(1)"),
                    4 => send("window:close"),
                    _ => {}
                }
            },
            _ => {}
        }
        return 0;
    }
    if msg != 0 && msg == RESTART.get() && ACTIVE.get() && !notify(hwnd, NIM_ADD) {
        send("window:restore");
    }
    if msg == WM_NCDESTROY && ACTIVE.replace(false) {
        notify(hwnd, NIM_DELETE);
    }
    unsafe { DefSubclassProc(hwnd, msg, wp, lp) }
}

const ACTIONS: [&str; 5] = [
    "toggle()",
    "step(-1)",
    "step(1)",
    "if(current) favorite(current)",
    "toggleIsland()",
];
#[link(name = "user32")]
unsafe extern "system" {
    fn RegisterHotKey(hwnd: HWND, id: i32, modifiers: u32, key: u32) -> i32;
    fn UnregisterHotKey(hwnd: HWND, id: i32) -> i32;
}
pub const DEFAULT_KEYS: [[u32; 2]; 5] = [[3,32],[3,37],[3,39],[3,76],[3,73]];

fn register_keys(keys: [[u32; 2]; 5], mut register: impl FnMut(i32,u32,u32) -> bool) -> u8 {
    let mut failed = 0;
    for (index, [mods, key]) in keys.into_iter().enumerate() {
        if !matches!(mods, 1|2|3|5|6|7)
            || !matches!(key, 32|37..=40|48..=57|65..=90|112..=123)
            || !register(710 + index as i32, 0x4000 | mods, key)
        {
            failed |= 1 << index;
        }
    }
    failed
}

pub fn bind(window: &Window, keys: Option<[[u32; 2]; 5]>) -> u8 {
    let hwnd = window.hwnd() as HWND;
    for id in 710..715 {
        unsafe { UnregisterHotKey(hwnd, id); }
    }
    let Some(keys) = keys else { return 0 };
    register_keys(keys, |id, mods, key| unsafe {
        RegisterHotKey(hwnd, id, mods, key) != 0
    })
}

#[cfg(test)]
mod key_tests {
    use super::*;
    #[test]
    fn conflict_keeps_other_actions_and_ids() {
        let mut ids = Vec::new();
        let mask = register_keys(DEFAULT_KEYS, |id, mods, _| {
            assert_eq!(mods, 0x4003);
            ids.push(id);
            id != 710 && id != 713
        });
        assert_eq!(mask, 9);
        assert_eq!(ids, [710,711,712,713,714]);
        assert_eq!(ACTIONS[2], "step(1)");
    }

    #[test]
    fn malformed_binding_does_not_disable_neighbors() {
        let mut keys = DEFAULT_KEYS;
        keys[1] = [0, 32];
        keys[3] = [6, 118];
        assert_eq!(register_keys(keys, |_, m, _| m != 0), 2);
    }
}

pub fn startup(change: Option<bool>) -> std::io::Result<bool> {
    use std::{os::windows::process::CommandExt, process::Command};
    let path = std::env::current_exe()?;
    let value = format!("\"{}\" --island", path.display());
    let reg = std::path::PathBuf::from(
        std::env::var_os("SystemRoot").ok_or(std::io::ErrorKind::NotFound)?,
    )
    .join(r"System32\reg.exe");
    let run = |op: &str| {
        let mut cmd = Command::new(&reg);
        cmd.creation_flags(0x08000000).args([
            op,
            r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run",
            "/v",
            "Luma",
            "/reg:64",
        ]);
        cmd
    };
    let result = run("query").output()?;
    let exists = result.status.success();
    if exists && !String::from_utf8_lossy(&result.stdout).contains("--island") {
        return Err(std::io::ErrorKind::AlreadyExists.into());
    }
    if let Some(on) = change {
        if on {
            if !run("add")
                .args(["/t", "REG_SZ", "/d", &value, "/f"])
                .output()?
                .status
                .success()
            {
                return Err(std::io::ErrorKind::PermissionDenied.into());
            }
        } else if exists && !run("delete").arg("/f").output()?.status.success() {
            return Err(std::io::ErrorKind::PermissionDenied.into());
        }
        return Ok(on);
    }
    Ok(exists && String::from_utf8_lossy(&result.stdout).contains("--island"))
}

use serde_json::json;
use std::{
    io,
    os::windows::process::CommandExt,
    path::PathBuf,
    process::{Command, Stdio},
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, Ordering},
    },
    thread,
};
use tao::event_loop::EventLoopProxy;

const CHANNEL: &str = "Luma5553/Luneko";
fn run(digest: Option<&str>) -> io::Result<String> {
    let exe = std::env::current_exe()?;
    let ps = PathBuf::from(std::env::var_os("SystemRoot").ok_or(io::ErrorKind::NotFound)?)
        .join(r"System32\WindowsPowerShell\v1.0\powershell.exe");
    let out = Command::new(ps)
        .args([
            "-NonInteractive",
            "-NoProfile",
            "-Command",
            include_str!("releases.ps1"),
        ])
        .env("LUMA_REPO", CHANNEL)
        .env("LUMA_EXE", &exe)
        .env("LUMA_VERSION", env!("CARGO_PKG_VERSION"))
        .env("LUMA_DIGEST", digest.unwrap_or_default())
        .creation_flags(0x08000000)
        .stdin(Stdio::null())
        .output()?;
    if !out.status.success() {
        return Err(io::ErrorKind::Other.into());
    }
    Ok(String::from_utf8_lossy(&out.stdout).trim().to_owned())
}
pub struct Updater {
    events: EventLoopProxy<String>,
    busy: Arc<AtomicBool>,
    ready: Arc<Mutex<Option<String>>>,
}
impl Updater {
    pub fn new(events: EventLoopProxy<String>) -> Self {
        Self {
            events,
            busy: Arc::new(AtomicBool::new(false)),
            ready: Arc::new(Mutex::new(None)),
        }
    }
    pub fn check(&self) {
        self.start(false)
    }
    pub fn install(&self) {
        self.start(true)
    }
    fn start(&self, install: bool) {
        if self.busy.swap(true, Ordering::AcqRel) {
            return;
        }
        let digest = self.ready.lock().unwrap().take();
        let (events, busy, ready) = (self.events.clone(), self.busy.clone(), self.ready.clone());
        thread::spawn(move || {
            let report = |msg: &str, available: bool, working: bool| {
                let _ = events.send_event(format!(
                    "window.updateStatus({},{},{},{},{})",
                    json!(CHANNEL),
                    json!(msg),
                    available,
                    working,
                    json!(env!("CARGO_PKG_VERSION"))
                ));
            };
            let installing = install && digest.is_some();
            report(
                if installing {
                    "Устанавливаем обновление…"
                } else {
                    "Проверяем GitHub и загружаем новую версию, если она есть…"
                },
                false,
                true,
            );
            let result = run(if installing { digest.as_deref() } else { None });
            let (msg,available) = match result.as_deref() {
                Ok("current") => ("Установлена актуальная версия".to_owned(),false),
                Ok("installed") if installing => {
                    let _ = events.send_event("window:close".into());
                    return;
                }
                Ok(line) if !installing && package(line).is_some() => {
                    let (version, hash) = package(line).unwrap();
                    *ready.lock().unwrap()=Some(hash.into());
                    (format!("Luneko {version} загружена и проверена."),true)
                }
                _ if installing => ("Замена не удалась. Проверьте права на папку и повторите проверку.".into(),false),
                _ => ("Не удалось получить проверенное обновление. Проверьте доступ к GitHub и повторите попытку.".into(),false)
            };
            busy.store(false, Ordering::Release);
            report(&msg, available, false);
        });
    }
}
fn package(line: &str) -> Option<(&str, &str)> {
    let (version, hash) = line.strip_prefix("ready:")?.split_once(':')?;
    (version.split('.').count() == 3
        && version.split('.').all(|s| s.parse::<u32>().is_ok())
        && hash.len() == 64
        && hash.bytes().all(|b| b.is_ascii_hexdigit()))
    .then_some((version, hash))
}
#[test]
fn accepts_only_verified_package_ids() {
    assert!(package(&format!("ready:1.9.1:{}", "a".repeat(64))).is_some());
    assert!(package("ready:1.9.1:../other").is_none());
    assert!(package("ready:1.9.1").is_none());
}

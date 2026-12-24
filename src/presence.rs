//! Optional local Discord RPC. No account token, file path or playback URL is sent.
use serde_json::{Value, json};
use std::{
    fs::{File, OpenOptions},
    io::{self, Read, Write},
    os::windows::io::AsRawHandle,
    sync::mpsc::{self, RecvTimeoutError, Sender},
    thread,
    time::{Duration, Instant},
};
use tao::event_loop::EventLoopProxy;
#[link(name = "kernel32")]
unsafe extern "system" {
    fn PeekNamedPipe(
        pipe: *mut std::ffi::c_void,
        buffer: *mut u8,
        size: u32,
        read: *mut u32,
        available: *mut u32,
        left: *mut u32,
    ) -> i32;
}
fn pending(pipe: &File) -> io::Result<u32> {
    let mut available = 0;
    // The handle remains open during the call. Only the byte count is requested.
    let ok = unsafe {
        PeekNamedPipe(
            pipe.as_raw_handle(),
            std::ptr::null_mut(),
            0,
            std::ptr::null_mut(),
            &mut available,
            std::ptr::null_mut(),
        )
    };
    if ok == 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(available)
    }
}
fn send(pipe: &mut File, op: u32, msg: &Value) -> io::Result<()> {
    let data = serde_json::to_vec(msg)?;
    let mut out = op.to_le_bytes().to_vec();
    out.extend((data.len() as u32).to_le_bytes());
    out.extend(data);
    pipe.write_all(&out)
}
fn response(pipe: &mut File) -> io::Result<Value> {
    let until = Instant::now() + Duration::from_secs(4);
    let wait = |n: u32| -> io::Result<()> {
        while pending(pipe)? < n {
            if Instant::now() > until {
                return Err(io::ErrorKind::TimedOut.into());
            }
            thread::sleep(Duration::from_millis(40));
        }
        Ok(())
    };
    wait(8)?;
    let mut head = [0; 8];
    pipe.read_exact(&mut head)?;
    let len = u32::from_le_bytes(head[4..].try_into().unwrap());
    if len > 65536 {
        return Err(io::ErrorKind::InvalidData.into());
    }
    let mut data = vec![0; len as usize];
    pipe.read_exact(&mut data)?;
    let packet: Value = serde_json::from_slice(&data)?;
    match u32::from_le_bytes(head[..4].try_into().unwrap()) {
        1 => Ok(packet),
        3 => {
            send(pipe, 4, &packet)?;
            Ok(Value::Null)
        }
        _ => Err(io::ErrorKind::ConnectionAborted.into()),
    }
}
fn connect(id: &str) -> io::Result<File> {
    for n in 0..10 {
        let Ok(mut pipe) = OpenOptions::new()
            .read(true)
            .write(true)
            .open(format!(r"\\.\pipe\discord-ipc-{n}"))
        else {
            continue;
        };
        send(&mut pipe, 0, &json!({"v":1,"client_id":id}))?;
        if response(&mut pipe)?["evt"] == "READY" {
            return Ok(pipe);
        }
        return Err(io::ErrorKind::PermissionDenied.into());
    }
    Err(io::ErrorKind::NotFound.into())
}
fn activity(track: &Value) -> Value {
    let Some(title) = track["title"].as_str() else {
        return Value::Null;
    };
    let short = |v: &str| v.chars().take(100).collect::<String>();
    let title = if title.chars().count() < 2 {
        format!("♫ {title}")
    } else {
        short(title)
    };
    let artist = track["artist"]
        .as_str()
        .filter(|s| s.chars().count() > 1)
        .unwrap_or("Luneko");
    let mut activity = json!({"type":2,"details":title,"state":short(artist),"instance":false});
    if let (Some(start), Some(end)) = (track["start"].as_u64(), track["end"].as_u64()) {
        if end > start && end - start <= 604800 {
            activity["timestamps"] = json!({"start":start,"end":end});
        }
    }
    activity
}
const ID: &str = "1585044344312696955";
#[test]
fn luneko_track_card(){
    let mut t=json!({"artist":"Test","title":"Test song","mode":"Daycore 0.5×","url":"https://soundcloud.com/test/demo","art":"https://i1.sndcdn.com/test.jpg"});
    let a=presence_activity(&t);
    assert_eq!(a["buttons"][0]["url"],t["url"]);
    assert_eq!(a["assets"]["large_image"],t["art"]);
    assert!(a["state"].as_str().unwrap().contains("Daycore"));
    t["url"]=json!("https://soundcloud.com.invalid/a/b");
    let a=presence_activity(&t);
    assert!(a["assets"].is_null()&&a["buttons"].is_null());
}
fn presence_activity(track: &Value) -> Value {
    if track.is_null() {
        return json!({"type":0,"details":"Luneko · Музыкальный плеер","state":"На паузе","instance":false});
    }
    let mut music = activity(track);
    if let Some(artist) = music["state"].as_str() {
        music["state"] = json!(format!("{} · Luneko", artist));
    }
    if let Some(mode)=track["mode"].as_str(){
        let artist=music["state"].as_str().unwrap_or("").to_string();
        music["state"]=json!(format!("{artist} · {mode}").chars().take(126).collect::<String>());
    }
    let public=|s:&str,domain:&str|url::Url::parse(s).is_ok_and(|u|u.scheme()=="https"&&u.host_str()==Some(domain)&&u.username().is_empty()&&u.password().is_none()&&u.query().is_none()&&u.fragment().is_none());
    if let Some(href)=track["url"].as_str().filter(|s|public(s,"soundcloud.com")&&s.len()<500){
        music["buttons"]=json!([{"label":"Открыть трек","url":href}]);
        if let Some(img)=track["art"].as_str().filter(|s|public(s,"i1.sndcdn.com")&&s.len()<256){
            music["assets"]=json!({"large_image":img,"large_text":"Luneko"});
        }
    }
    music
}
fn set(pipe: &mut File, payload: &Value, nonce: u64) -> io::Result<()> {
    let key = nonce.to_string();
    send(
        pipe,
        1,
        &json!({"cmd":"SET_ACTIVITY","args":{"pid":std::process::id(),"activity":payload},"nonce":key}),
    )?;
    for _ in 0..4 {
        let ack = response(pipe)?;
        if ack["evt"] == "ERROR" {
            return Err(io::ErrorKind::PermissionDenied.into());
        }
        if ack["nonce"] == key && ack["cmd"] == "SET_ACTIVITY" {
            return Ok(());
        }
    }
    Err(io::ErrorKind::InvalidData.into())
}
pub fn worker(events: EventLoopProxy<String>) -> Sender<String> {
    let (tx, rx) = mpsc::channel::<String>();
    thread::spawn(move || {
        let report = |s: &str| {
            let _ = events.send_event(format!("window.rpcStatus({})", json!(s)));
        };
        let mut enabled = false;
        let mut track = Value::Null;
        let mut socket: Option<File> = None;
        let mut serial = 0;
        loop {
            let msg = if !enabled {
                match rx.recv() {
                    Ok(s) => s,
                    Err(_) => return,
                }
            } else {
                match rx.recv_timeout(Duration::from_secs(6)) {
                    Ok(s) => s,
                    Err(RecvTimeoutError::Disconnected) => return,
                    Err(RecvTimeoutError::Timeout) => {
                        if let Some(p) = socket.as_mut() {
                            match pending(p) {
                                Ok(0) => continue,
                                Ok(_) => {
                                    if response(p).is_ok() {
                                        continue;
                                    }
                                }
                                Err(_) => {}
                            }
                            socket = None;
                        }
                        String::new()
                    }
                }
            };
            if !msg.is_empty() {
                let latest = rx.try_iter().last().unwrap_or(msg);
                let Ok(value) = serde_json::from_str::<Value>(&latest) else {
                    continue;
                };
                enabled = value["enabled"] == true;
                track = value["track"].clone();
            }
            if !enabled {
                if let Some(mut old) = socket.take() {
                    serial += 1;
                    let _ = set(&mut old, &Value::Null, serial);
                }
                report("Выключено");
                continue;
            }
            if socket.is_none() {
                match connect(ID) {
                    Ok(p) => socket = Some(p),
                    Err(e) => {
                        report(if e.kind() == io::ErrorKind::NotFound {
                            "Запусти Discord для Windows. Повторим подключение автоматически."
                        } else {
                            "Ждём ответа от Discord. Повторим подключение автоматически."
                        });
                        continue;
                    }
                }
            }
            serial += 1;
            if set(socket.as_mut().unwrap(), &presence_activity(&track), serial).is_err() {
                let mut plain=presence_activity(&track);
                plain.as_object_mut().unwrap().remove("assets");
                plain.as_object_mut().unwrap().remove("buttons");
                serial+=1;
                if set(socket.as_mut().unwrap(),&plain,serial).is_ok(){report("Discord принял текст без обложки и кнопки");continue;}
                socket = None;
                report("Discord не принял статус. Повторим подключение автоматически.");
            } else if track.is_null() {
                report("Discord принял карточку Luneko · На паузе")
            } else {
                report("Статус передан в Discord")
            }
        }
    });
    tx
}
#[test]
fn public_metadata_only() {
    let v = activity(
        &json!({"title":"Sunset","artist":"Example","file":"private.wav","url":"not-used"}),
    );
    assert_eq!(
        v,
        json!({"details":"Sunset","state":"Example","type":2,"instance":false})
    );
    assert!(activity(&Value::Null).is_null());
}
#[test]
fn automatic_presence() {
    let idle = presence_activity(&Value::Null);
    assert_eq!(idle["type"], 0);
    assert!(idle["details"].as_str().unwrap().contains("Luneko"));
    assert!(idle["timestamps"].is_null());
    let music =
        presence_activity(&json!({"title":"Sunset","artist":"Example","start":100,"end":300}));
    assert_eq!(music["type"], 2);
    assert_eq!(music["timestamps"]["end"], 300);
    assert_eq!(music["state"], "Example · Luneko");
    assert_eq!(music["details"], "Sunset");
}

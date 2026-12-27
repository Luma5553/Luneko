#![windows_subsystem = "windows"]
mod desktop;
mod frame;
mod likes;
mod media;
mod mobile;
mod network;
mod presence;
mod sets;
mod tray;
mod thumbnail;
mod overlay;
mod updates;
use media::{Library, Reply};
use std::{
    borrow::Cow,
    fs,
    path::PathBuf,
    sync::{Arc, Mutex},
    thread,
};
use tao::{
    dpi::{LogicalSize, PhysicalPosition},
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder},
    platform::windows::WindowBuilderExtWindows,
    window::{Fullscreen, Icon, Theme, WindowBuilder},
};
use url::Url;
use wry::{NewWindowResponse, WebContext, WebViewBuilderExtWindows, http::Response};

fn allowed(link: &str) -> bool {
    Url::parse(link).is_ok_and(|u| {
        u.scheme() == "https"
            && u.port().is_none()
            && u.username().is_empty()
            && u.password().is_none()
            && matches!(
                u.host_str(),
                Some(
                    "soundcloud.com"
                        | "www.soundcloud.com"
                        | "on.soundcloud.com"
                        | "m.soundcloud.com"
                )
            )
    })
}

fn resource(mime: &str, data: &'static [u8]) -> Reply {
    Response::builder().header("Content-Type",mime).header("X-Content-Type-Options","nosniff")
    .header("Content-Security-Policy","default-src 'self'; frame-src https://w.soundcloud.com; img-src 'self' blob: https://*.sndcdn.com; style-src 'self' 'unsafe-inline'; script-src 'self' https://w.soundcloud.com/player/api.js; connect-src 'self' https://lrclib.net https://soundcloud.com https://*.sndcdn.com; object-src 'none'; base-uri 'none'")
    .body(Cow::Borrowed(data)).unwrap()
}

fn main() {
    let island_launch=std::env::args_os().nth(1).is_some_and(|s|s=="--island");
    if std::env::args_os()
        .nth(1)
        .is_some_and(|s| s == "--network-restart" || s == "--update-restart")
    {
        thread::sleep(std::time::Duration::from_millis(1800));
    }
    let data = PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap()).join("LumaPlayer");
    fs::create_dir_all(&data).expect("AppData");
    let network_file = data.join("connection.txt");
    let connection_script = network::init(&network_file);
    let registry = data.join("files.json");
    let files: Library = fs::read(&registry)
        .ok()
        .and_then(|b| serde_json::from_slice(&b).ok())
        .unwrap_or_default();
    let library = Arc::new(Mutex::new(files));
    let reader = library.clone();
    let events = EventLoopBuilder::<String>::with_user_event().build();
    let monitor = events.primary_monitor();
    let desktop = monitor
        .as_ref()
        .map(|m| m.size().to_logical::<f64>(m.scale_factor()))
        .unwrap_or(LogicalSize::new(1920., 1080.));
    let width = (desktop.width - 32.).clamp(420., 1080.);
    let height = (desktop.height - 120.).clamp(570., 720.);
    let window = WindowBuilder::new()
        .with_title("Luneko")
        .with_drag_and_drop(false)
        .with_undecorated_shadow(false)
        .with_decorations(false)
        .with_no_redirection_bitmap(true)
        .with_transparent(true)
        .with_maximizable(false)
        .with_theme(Some(Theme::Dark))
        .with_window_icon(Icon::from_rgba(include_bytes!("icon.rgba").to_vec(), 128, 128).ok())
        .with_inner_size(LogicalSize::new(width, height))
        .with_visible(false)
        .with_min_inner_size(LogicalSize::new(420, 570))
        .build(&events)
        .unwrap();
    let mut context = WebContext::new(Some(data.join("WebView")));
    let mut public_context = WebContext::new(Some(data.join("Public")));
    let public_host = WindowBuilder::new()
        .with_visible(false)
        .with_focused(false)
        .with_skip_taskbar(true)
        .with_inner_size(LogicalSize::new(1150, 940))
        .build(&events)
        .unwrap();
    let public_proxy = events.create_proxy();
    let mut collector: Option<(u64, wry::WebView)> = None;
    let likes_host = WindowBuilder::new()
        .with_visible(false)
        .with_focused(false)
        .with_skip_taskbar(true)
        .with_inner_size(LogicalSize::new(1150, 1150))
        .build(&events)
        .unwrap();
    let mut likes_view: Option<(u64, wry::WebView)> = None;
    let wave_host = WindowBuilder::new()
        .with_visible(false)
        .with_focused(false)
        .with_skip_taskbar(true)
        .with_inner_size(LogicalSize::new(1150, 1150))
        .build(&events)
        .unwrap();
    let mut wave_view: Option<(u64, wry::WebView)> = None;
    let search_host = WindowBuilder::new()
        .with_visible(false)
        .with_focused(false)
        .with_skip_taskbar(true)
        .with_inner_size(LogicalSize::new(1150, 1150))
        .build(&events)
        .unwrap();
    let mut search_view: Option<(u64, wry::WebView)> = None;
    let island = WindowBuilder::new()
        .with_title("Luneko Mini")
        .with_drag_and_drop(false)
        .with_undecorated_shadow(false)
        .with_inner_size(LogicalSize::new(394, 54))
        .with_resizable(false)
        .with_maximizable(false)
        .with_decorations(false)
        .with_no_redirection_bitmap(true)
        .with_transparent(true)
        .with_skip_taskbar(true)
        .with_always_on_top(true)
        .with_visible(false)
        .with_focused(false)
        .build(&events)
        .unwrap();
    if let Some(screen) = monitor {
        let origin = screen.position();
        let scale = screen.scale_factor();
        window.set_outer_position(PhysicalPosition::new(
            origin.x + ((desktop.width - width) * scale * 0.5) as i32,
            origin.y + (((desktop.height - height) * 0.5).max(64.) * scale) as i32,
        ));
        let x = origin.x + (screen.size().width as i32 - island.outer_size().width as i32) / 2;
        island.set_outer_position(PhysicalPosition::new(
            x,
            origin.y + (8.0 * screen.scale_factor()) as i32,
        ));
    }
    let mini_proxy = events.create_proxy();
    let images = library.clone();
    let mini = network::builder(&mut context)
        .with_transparent(true)
        .with_https_scheme(true)
        .with_custom_protocol("luma".into(), move |_, req| {
            let path = req.uri().path();
            match path {
                "/mini" => resource(
                    "text/html; charset=utf-8",
                    include_bytes!("../ui/mini.html"),
                ),
                "/motion.js" => resource(
                    "text/javascript; charset=utf-8",
                    include_bytes!("../ui/motion.js"),
                ),
                "/mini.js" => resource(
                    "text/javascript; charset=utf-8",
                    include_bytes!("../ui/mini.js"),
                ),
                _ => path
                    .strip_prefix("/art/")
                    .and_then(|id| images.lock().ok()?.get(id).cloned())
                    .and_then(|file| media::cover(&file))
                    .unwrap_or_else(|| {
                        Response::builder()
                            .status(404)
                            .body(Cow::Borrowed(&[][..]))
                            .unwrap()
                    }),
            }
        })
        .with_navigation_handler(|s| {
            matches!(
                s.as_str(),
                "https://luma.localhost/mini" | "luma://localhost/mini"
            )
        })
        .with_ipc_handler(move |req| {
            if req.uri().host() == Some("luma.localhost") {
                match req.body().as_str() {
                    "restore" => {
                        let _ = mini_proxy.send_event("window:restore".into());
                    }
                    "drag" => {
                        let _ = mini_proxy.send_event("mini:drag".into());
                    }
                    command @ ("expand" | "collapse") => {
                        let _ = mini_proxy.send_event(format!("mini:{command}"));
                    }
                    _ => {}
                }
            }
        })
        .with_url("luma://localhost/mini")
        .build(&island)
        .unwrap_or_else(|_| startup_error());
    frame::shape(&island, true);
    // Wait for the saved visibility preference before showing the overlay.
    let proxy = events.create_proxy();
    let overlay=std::cell::RefCell::new(overlay::Overlay::default());
    let presence_tx = presence::worker(events.create_proxy());
    let updates = updates::Updater::new(events.create_proxy());
    let (drop_tx,drop_lib,drop_reg)=(proxy.clone(),library.clone(),registry.clone());
    let view = network::builder(&mut context)
        .with_drag_drop_handler(move |event| {
            if let wry::DragDropEvent::Drop{paths,..}=event {
                let (tx,lib,reg)=(drop_tx.clone(),drop_lib.clone(),drop_reg.clone());
                thread::spawn(move ||import_music(paths,tx,lib,reg));
            }
            true
        })
        .with_initialization_script(&connection_script)
        .with_initialization_script(&format!("window.islandLaunch={island_launch};"))
        .with_initialization_script_for_main_only(include_str!("../ui/audiofx.js"), false)
        .with_initialization_script_for_main_only(include_str!("../ui/tempo.js"), false)
        .with_transparent(true)
        .with_autoplay(true)
        .with_https_scheme(true)
        .with_custom_protocol("luma".into(), move |_, req| {
            let path = req.uri().path();
            match path {
                "/" => resource(
                    "text/html; charset=utf-8",
                    include_bytes!("../ui/index.html"),
                ),
                "/motion.js" => resource(
                    "text/javascript; charset=utf-8",
                    include_bytes!("../ui/motion.js"),
                ),
                "/care.js" => resource("text/javascript; charset=utf-8",include_bytes!("../ui/care.js")),
                "/stream.js" => resource("text/javascript; charset=utf-8",include_bytes!("../ui/stream.js")),
                "/twitch.js" => resource("text/javascript; charset=utf-8",include_bytes!("../ui/twitch.js")),
                "/tools.js" => resource("text/javascript; charset=utf-8",include_bytes!("../ui/tools.js")),
                "/looks.js" => resource("text/javascript; charset=utf-8",include_bytes!("../ui/looks.js")),
                "/next.js" => resource("text/javascript; charset=utf-8",include_bytes!("../ui/next.js")),
                "/luneko.js" => resource("text/javascript; charset=utf-8",include_bytes!("../ui/luneko.js")),
                "/mobile.js" => resource("text/javascript; charset=utf-8",include_bytes!("../ui/mobile.js")),
                "/qrcode.js" => resource("text/javascript; charset=utf-8",include_bytes!("../ui/qrcode.js")),
                "/v2.js" => resource("text/javascript; charset=utf-8",include_bytes!("../ui/v2.js")),
                "/v2.css" => resource("text/css; charset=utf-8",include_bytes!("../ui/v2.css")),
                "/app.js" => resource(
                    "text/javascript; charset=utf-8",
                    include_bytes!("../ui/app.js"),
                ),
                "/moments.js" => resource(
                    "text/javascript; charset=utf-8",
                    include_bytes!("../ui/moments.js"),
                ),
                "/features.js" => resource(
                    "text/javascript; charset=utf-8",
                    include_bytes!("../ui/features.js"),
                ),
                "/crossfade.js" => resource(
                    "text/javascript; charset=utf-8",
                    include_bytes!("../ui/crossfade.js"),
                ),
                "/guest.js" => resource(
                    "text/javascript; charset=utf-8",
                    include_bytes!("../ui/guest.js"),
                ),
                "/guest.css" => {
                    resource("text/css; charset=utf-8", include_bytes!("../ui/guest.css"))
                }
                "/network.js" => resource(
                    "text/javascript; charset=utf-8",
                    include_bytes!("../ui/network.js"),
                ),
                "/wave.js" => resource(
                    "text/javascript; charset=utf-8",
                    include_bytes!("../ui/wave.js"),
                ),
                "/likes.js" => resource(
                    "text/javascript; charset=utf-8",
                    include_bytes!("../ui/likes.js"),
                ),
                "/extras.js" => resource(
                    "text/javascript; charset=utf-8",
                    include_bytes!("../ui/extras.js"),
                ),
                "/extras.css" => resource(
                    "text/css; charset=utf-8",
                    include_bytes!("../ui/extras.css"),
                ),
                "/style.css" => {
                    resource("text/css; charset=utf-8", include_bytes!("../ui/style.css"))
                }
                _ => {
                    let file = path
                        .rsplit('/')
                        .next()
                        .and_then(|id| reader.lock().ok()?.get(id).cloned());
                    file.and_then(|p| {
                        if path.starts_with("/art/") {
                            media::cover(&p)
                        } else if path.starts_with("/audio/") {
                            media::stream(&p, &req)
                        } else {
                            None
                        }
                    })
                    .unwrap_or_else(|| {
                        Response::builder()
                            .status(404)
                            .body(Cow::Borrowed(&[][..]))
                            .unwrap()
                    })
                }
            }
        })
        .with_navigation_handler(|s| {
            matches!(
                s.as_str(),
                "https://luma.localhost/" | "luma://localhost/" | "luma://localhost"
            )
        })
        .with_new_window_req_handler(|link, _| {
            if allowed(&link) {
                let _ = open::that_detached(link);
            }
            NewWindowResponse::Deny
        })
        .with_ipc_handler(move |req| {
            if req.uri().host() != Some("luma.localhost") {
                return;
            }
            let msg = req.body().as_str();
            if msg.starts_with("obs:"){overlay.borrow_mut().handle(msg,&proxy);return;}
            if mobile::handle(msg,&proxy){return;}
            if msg == "desktop:game" {
                let active=desktop::gaming();
                let _=proxy.send_event(format!("window.gameState?.({active})"));
                return;
            }
            if let Some(data)=msg.strip_prefix("export:"){
                use base64::Engine;
                if data.len()>32_000_000{return;}
                let Some((kind,raw))=data.split_once(':') else{return};
                let (name,bytes)=match kind{
                    "card"=>("Luneko.png",base64::engine::general_purpose::STANDARD.decode(raw).ok().filter(|v|v.starts_with(b"\x89PNG\r\n\x1a\n"))),
                    "list"=>("Luneko-playlist.json",Some(raw.as_bytes().to_vec())),
                    "backup"=>("Luneko-backup.json",Some(raw.as_bytes().to_vec())),
                    _=>return
                };
                let tx=proxy.clone();
                thread::spawn(move||{
                    if let Some(path)=rfd::FileDialog::new().set_file_name(name).save_file(){
                        let ok=bytes.is_some_and(|b|fs::write(path,b).is_ok());
                        let _=tx.send_event(format!("notify('{}')",if ok{"Файл сохранён"}else{"Не удалось записать файл"}));
                    }
                });return;
            }
            if msg.starts_with("keys:")||msg.starts_with("layout:"){
                if msg.len()<200{let _=proxy.send_event(msg.into());}return;
            }
            if let Some(data) = msg.strip_prefix("rpc:") {
                if data.len() < 2400 {
                    let _ = presence_tx.send(data.to_string());
                }
                return;
            }
            if matches!(msg, "updates:status" | "updates:check") {
                updates.check();
                return;
            }
            if msg == "updates:install" {
                updates.install();
                return;
            }
            if let Some((id, q)) = msg.strip_prefix("search:").and_then(|v| v.split_once(':')) {
                if id.parse::<u64>().is_ok() && !q.is_empty() && q.len() <= 800 {
                    let _ = proxy.send_event(msg.into());
                }
                return;
            }
            if msg.starts_with("connection:") && msg.len() <= 300 {
                let _ = proxy.send_event(msg.into());
                return;
            }
            if matches!(
                msg,
                "window:drag"
                    | "system:status" | "startup:on" | "startup:off" | "hotkeys:on" | "hotkeys:off"
                    | "window:full"
                    | "window:normal"
                    | "window:minimize"
                    | "window:tray"
                    | "window:close"
                    | "island:left"
                    | "island:center"
                    | "island:right"
                    | "island:hide"
                    | "sets:cancel"
                    | "likes:cancel"
                    | "wave:cancel"
                    | "search:cancel"
                    | "search:more"
                    | "likes:more"
                    | "likes:all"
            ) {
                let _ = proxy.send_event(msg.into());
                return;
            }
            if let Some((id, path)) = msg.strip_prefix("wave:").and_then(|v| v.split_once(':')) {
                if id.parse::<u64>().is_ok() && likes::track_path(path) {
                    let _ = proxy.send_event(msg.into());
                }
                return;
            }
            if let Some((id, slug)) = msg
                .strip_prefix("sets:")
                .or_else(|| msg.strip_prefix("likes:"))
                .and_then(|v| v.split_once(':'))
            {
                if id.parse::<u64>().is_ok() && sets::slug(slug) {
                    let _ = proxy.send_event(msg.into());
                }
                return;
            }
            if msg == "pick" {
                let proxy = proxy.clone();
                let library = library.clone();
                let registry = registry.clone();
                thread::spawn(move || {
                    let paths = rfd::FileDialog::new()
                        .add_filter("Музыка", media::TYPES)
                        .pick_files()
                        .unwrap_or_default();
                    import_music(paths,proxy,library,registry);
                });
            } else if let Some(id) = msg.strip_prefix("remove:") {
                let mut files = library.lock().unwrap();
                files.remove(id);
                if media::save(&registry, &files).is_err() {
                    let _ = proxy.send_event("window.storageError()".into());
                }
            } else if msg == "https://www.twitch.tv/activate" || msg == "https://t.me/squid_gamer_SEASON_3_SAN_GEHYN" || allowed(msg) {
                let _ = open::that_detached(msg);
            }
        })
        .with_url("luma://localhost/")
        .build(&window)
        .unwrap_or_else(|_| startup_error());
    frame::shape(&window, false);
    let tray_ready = tray::install(&window, events.create_proxy());
    let mut return_island = false;
    if !island_launch || !tray_ready || !tray::show(&window) {
        window.set_visible(true);window.set_focus();
        if island_launch {let _=view.evaluate_script("window.islandLaunch=false;window.sleepUi?.(false)");}
    }
    let mut width=394;
    let mut height=54;
    events.run(move |event, _, control| {
        let _keep_alive = (&island, &mini);
        *control = ControlFlow::Wait;
        match event {
            Event::WindowEvent {
                window_id,
                event: WindowEvent::Resized(_) | WindowEvent::ScaleFactorChanged { .. },
                ..
            } => {
                if window_id == window.id() {
                    frame::shape(&window, false)
                } else if window_id == island.id() {
                    frame::shape(&island, true)
                }
            }
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            } => *control = ControlFlow::Exit,
            Event::UserEvent(msg) => match msg.as_str() {
                s if s.starts_with("layout:")=>{
                    if let Ok([w,r])=serde_json::from_str::<[i32;2]>(&s[7..]){
                        width=w.clamp(352,540);
                        frame::radius(r.clamp(8,27));
                        island.set_inner_size(LogicalSize::new(width,height));
                        frame::shape(&island,true);
                    }
                }
                s if s.starts_with("keys:") || matches!(s,"hotkeys:on"|"hotkeys:off") => {
                    let enabled = s != "hotkeys:off";
                    let keys = match s.strip_prefix("keys:") {
                        Some(json) => serde_json::from_str::<[[u32; 2]; 5]>(json).ok(),
                        None => Some(tray::DEFAULT_KEYS),
                    };
                    let failed = if !enabled {
                        tray::bind(&window, None)
                    } else if tray_ready && keys.is_some() {
                        tray::bind(&window, keys)
                    } else {
                        tray::bind(&window, None);
                        31
                    };
                    let _ = view.evaluate_script(&format!(
                        "window.systemResult('keys',{enabled},{},{failed})", failed == 0
                    ));
                }
                "system:status" | "startup:on" | "startup:off" => {
                    let change=match msg.as_str(){"startup:on"=>Some(true),"startup:off"=>Some(false),_=>None};
                    let result=tray::startup(change);
                    let ok=result.is_ok();
                    let on=result.unwrap_or(false);
                    let _=view.evaluate_script(&format!("window.systemResult('startup',{on},{ok})"));
                }
                "search:cancel" => {
                    search_view.take();
                }
                "search:more" => {
                    if let Some((_, page)) = &search_view {
                        let _ = page.evaluate_script("window.lumaLoadLikes?.(false)");
                    }
                }
                s if s.starts_with("searchDone:") => {
                    if search_view
                        .as_ref()
                        .is_some_and(|(key, _)| Some(*key) == s[11..].parse().ok())
                    {
                        search_view.take();
                    }
                }
                s if s.starts_with("search:") => {
                    if let Some((id, term)) = s[7..].split_once(':') {
                        let id = id.parse::<u64>().unwrap();
                        search_view.take();
                        let query = format!("?{}", term);
                        match likes::collect(
                            &search_host,
                            &mut public_context,
                            &query,
                            id,
                            public_proxy.clone(),
                        ) {
                            Ok(web) => search_view = Some((id, web)),
                            Err(_) => {
                                let _ = view.evaluate_script(&format!(
                                    "window.receiveSearch({id},[],'stalled')"
                                ));
                            }
                        }
                    }
                }
                s if s.starts_with("connection:") => {
                    if network::restart(&network_file, &s[11..]).is_ok() {
                        *control = ControlFlow::Exit;
                    } else {
                        let _ = view.evaluate_script("window.networkSaveFailed()");
                    }
                }
                "wave:cancel" => {
                    wave_view.take();
                }
                s if s.starts_with("waveDone:") => {
                    if wave_view
                        .as_ref()
                        .is_some_and(|(key, _)| Some(*key) == s[9..].parse().ok())
                    {
                        wave_view.take();
                    }
                }
                s if s.starts_with("wave:") => {
                    if let Some((id, path)) = s[5..].split_once(':') {
                        let id = id.parse::<u64>().unwrap();
                        wave_view.take();
                        match likes::collect(
                            &wave_host,
                            &mut public_context,
                            path,
                            id,
                            public_proxy.clone(),
                        ) {
                            Ok(web) => wave_view = Some((id, web)),
                            Err(_) => {
                                let _ =
                                    view.evaluate_script(&format!("window.receiveWave({id},[])"));
                            }
                        }
                    }
                }
                "likes:cancel" => {
                    likes_view.take();
                }
                "likes:more" | "likes:all" => {
                    if let Some((_, page)) = &likes_view {
                        let _ = page.evaluate_script(&format!(
                            "window.lumaLoadLikes?.({})",
                            msg == "likes:all"
                        ));
                    }
                }
                s if s.starts_with("likesDone:") => {
                    if likes_view
                        .as_ref()
                        .is_some_and(|(key, _)| Some(*key) == s[10..].parse().ok())
                    {
                        likes_view.take();
                    }
                }
                s if s.starts_with("likes:") => {
                    if let Some((id, slug)) = s[6..].split_once(':') {
                        let id = id.parse::<u64>().unwrap();
                        likes_view.take();
                        match likes::collect(
                            &likes_host,
                            &mut public_context,
                            slug,
                            id,
                            public_proxy.clone(),
                        ) {
                            Ok(web) => likes_view = Some((id, web)),
                            Err(_) => {
                                let _ = view.evaluate_script(&format!(
                                    "window.receiveLikes({id},[],'stalled')"
                                ));
                            }
                        }
                    }
                }
                "sets:cancel" => {
                    collector.take();
                }
                s if s.starts_with("sets:") => {
                    if let Some((id, slug)) = s[5..].split_once(':') {
                        let id = id.parse::<u64>().unwrap();
                        collector.take();
                        match sets::collect(
                            &public_host,
                            &mut public_context,
                            slug,
                            id,
                            public_proxy.clone(),
                        ) {
                            Ok(web) => {
                                collector = Some((id, web));
                                let timer = public_proxy.clone();
                                thread::spawn(move || {
                                    thread::sleep(std::time::Duration::from_secs(26));
                                    let _ = timer.send_event(format!("timeout:{id}"));
                                });
                            }
                            Err(_) => {
                                let _ = view.evaluate_script(&format!(
                                    "window.receiveSets({id},[],true,false)"
                                ));
                            }
                        }
                    }
                }
                s if s.starts_with("done:") || s.starts_with("timeout:") => {
                    if let Some((kind, id)) = s.split_once(':') {
                        if collector
                            .as_ref()
                            .is_some_and(|(key, _)| Some(*key) == id.parse().ok())
                        {
                            collector.take();
                            if kind == "timeout" {
                                let _ = view.evaluate_script(&format!(
                                    "window.receiveSets({id},[],true,false)"
                                ));
                            }
                        }
                    }
                }
                "mini:expand" | "mini:collapse" => {
                    height = if msg == "mini:expand" { 100 } else { 54 };
                    island.set_inner_size(LogicalSize::new(width, height));
                    frame::shape(&island, true);
                }
                "island:hide" => {
                    return_island = false;
                    let _ = mini.evaluate_script("collapseIsland()");
                    island.set_visible(false);
                }
                s if s.starts_with("island:") => {
                    if let Some(screen) = island.primary_monitor() {
                        let margin = (12. * screen.scale_factor()) as i32;
                        let gap = screen.size().width as i32 - island.outer_size().width as i32;
                        let x = match s {
                            "island:left" => margin,
                            "island:right" => gap - margin,
                            _ => gap / 2,
                        };
                        island.set_outer_position(PhysicalPosition::new(
                            screen.position().x + x,
                            screen.position().y + (8. * screen.scale_factor()) as i32,
                        ));
                    }
                    if window.fullscreen().is_some() {
                        return_island = true;
                    } else if !island.is_visible() {
                        island.set_visible(true);
                        window.set_focus();
                    }
                }
                "window:full" => {
                    if window.fullscreen().is_none() {
                        return_island = island.is_visible();
                        island.set_visible(false);
                        let _ = mini.evaluate_script("collapseIsland()");
                        window
                            .set_fullscreen(Some(Fullscreen::Borderless(window.current_monitor())));
                        frame::shape(&window, false);
                    }
                }
                "window:normal" => {
                    if window.fullscreen().is_some() {
                        window.set_fullscreen(None);
                        frame::shape(&window, false);
                        if return_island {
                            island.set_visible(true);
                            window.set_focus();
                        }
                    }
                }
                "window:drag" => {
                    if window.fullscreen().is_none() {
                        frame::drag(&window)
                    }
                }
                "mini:drag" => frame::drag(&island),
                "window:minimize" => window.set_minimized(true),
                "window:tray" => {
                    if tray_ready && tray::show(&window) {
                        let _ = view.evaluate_script("window.sleepUi?.(true)");
                        window.set_visible(false);
                    } else {
                        let _ = view.evaluate_script(
                            "notify('Трей недоступен. Окно свёрнуто на панель задач')",
                        );
                        window.set_minimized(true);
                    }
                }
                "window:restore" => {
                    tray::remove(&window);
                    let _ = view.evaluate_script("window.sleepUi?.(false)");
                    if !window.is_visible() {
                        window.set_visible(true);
                    }
                    window.set_minimized(false);
                    window.set_focus();
                }
                "window:close" => *control = ControlFlow::Exit,
                script => {
                    let _ = view.evaluate_script(script);
                }
            },
            Event::LoopDestroyed => tray::remove(&window),
            _ => (),
        }
    })
}

fn startup_error() -> ! {
    rfd::MessageDialog::new().set_title("Luneko").set_description("Не удалось запустить WebView2. Закройте другие окна Luneko и откройте приложение снова. Если ошибка останется, проверьте установку Microsoft Edge WebView2 Runtime.").show();
    std::process::exit(1)
}

#[test]
fn soundcloud_links() {
    assert!(allowed("https://soundcloud.com/artist/track"));
    assert!(!allowed("https://soundcloud.com.example.org/a"));
    assert!(!allowed("file:///C:/x"));
}

fn import_music(paths:Vec<PathBuf>,proxy:tao::event_loop::EventLoopProxy<String>,library:Arc<Mutex<Library>>,registry:PathBuf){
                    let mut entries = Vec::new();
                    for path in paths {
                        if !path.is_file() || !path
                            .extension()
                            .and_then(|s| s.to_str())
                            .is_some_and(|ext| media::TYPES.contains(&ext.to_lowercase().as_str()))
                        {
                            continue;
                        }
                        let (id, entry) = media::inspect(&path);
                        library.lock().unwrap().insert(id, path);
                        entries.push(entry);
                    }
                    if entries.is_empty(){let _=proxy.send_event("window.addFiles([])".into());return;}
                    if !entries.is_empty()
                        && media::save(&registry, &library.lock().unwrap()).is_err()
                    {
                        let _ = proxy.send_event("window.storageError()".into());
                    }
                    let _ = proxy.send_event(format!(
                        "window.addFiles({})",
                        serde_json::to_string(&entries).unwrap()
                    ));
}

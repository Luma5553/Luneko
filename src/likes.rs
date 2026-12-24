use crate::sets::slug;
use serde_json::{Value, json};
use tao::{event_loop::EventLoopProxy, window::Window};
use wry::{NewWindowResponse, WebView};

fn entry(row: &Value) -> Option<Value> {
    let path = row["path"].as_str()?;
    let parts = path.strip_prefix('/')?.split('/').collect::<Vec<_>>();
    let collection = match parts.as_slice() {
        [artist, track] if slug(artist) && slug(track) => false,
        [artist, "sets", name] if slug(artist) && slug(name) => true,
        _ => return None,
    };
    let title = row["title"].as_str()?.chars().take(240).collect::<String>();
    let artist = row["artist"]
        .as_str()?
        .chars()
        .take(140)
        .collect::<String>();
    let art = row["art"].as_str().filter(|s| {
        s.len() < 1000
            && url::Url::parse(s).is_ok_and(|u| {
                u.scheme() == "https" && u.host_str().is_some_and(|h| h.ends_with(".sndcdn.com"))
            })
    });
    let genre = row["genre"]
        .as_str()
        .unwrap_or("")
        .chars()
        .take(80)
        .collect::<String>();
    Some(
        json!({"id":format!("link:{path}"),"url":format!("https://soundcloud.com{path}"),"position":row["position"].as_u64(),"title":title,"artist":artist,"art":art,"collection":collection,"duration":0,"genre":genre}),
    )
}

pub fn track_path(path: &str) -> bool {
    path.strip_prefix('/')
        .and_then(|p| p.split_once('/'))
        .is_some_and(|(a, t)| slug(a) && slug(t))
}

pub fn collect(
    parent: &Window,
    context: &mut wry::WebContext,
    profile: &str,
    token: u64,
    proxy: EventLoopProxy<String>,
) -> wry::Result<WebView> {
    let wave = track_path(profile);
    let query = profile.strip_prefix('?');
    let path = if query.is_some() {
        "/search/sounds".to_owned()
    } else if wave {
        format!("{profile}/recommended")
    } else {
        format!("/{profile}/likes")
    };
    let mut url = format!("https://soundcloud.com{path}");
    if let Some(term) = query {
        let mut u = url::Url::parse(&url).unwrap();
        u.query_pairs_mut().append_pair("q", term);
        url = u.to_string();
    }
    let search = query.is_some();
    let destination = url.clone();
    crate::network::builder(context)
        .with_url(url)
        .with_autoplay(false)
        .with_incognito(true)
        .with_navigation_handler(move |s| s.trim_end_matches('/') == destination)
        .with_new_window_req_handler(|_, _| NewWindowResponse::Deny)
        .with_initialization_script(include_str!("../ui/public-likes.js"))
        .with_ipc_handler(move |req| {
            if req.uri().host() != Some("soundcloud.com")
                || req.uri().path().trim_end_matches('/') != path
                || req.body().len() > 180000
            {
                return;
            }
            let Ok(payload) = serde_json::from_str::<Value>(req.body()) else {
                return;
            };
            let Some(rows) = payload["items"].as_array() else {
                return;
            };
            let Some(state @ ("loading" | "more" | "done" | "stalled")) = payload["state"].as_str()
            else {
                return;
            };
            let items = rows.iter().filter_map(entry).collect::<Vec<_>>();
            if search {
                let _ = proxy.send_event(format!(
                    "window.receiveSearch({token},{},'{state}')",
                    json!(items)
                ));
                if matches!(state, "done" | "stalled") {
                    let _ = proxy.send_event(format!("searchDone:{token}"));
                }
                return;
            }
            if wave {
                let _ = proxy.send_event(format!("window.receiveWave({token},{})", json!(items)));
                let _ = proxy.send_event(format!("waveDone:{token}"));
                return;
            }
            let _ = proxy.send_event(format!(
                "window.receiveLikes({token},{},'{state}')",
                json!(items)
            ));
            if matches!(state, "done" | "stalled") {
                let _ = proxy.send_event(format!("likesDone:{token}"));
            }
        })
        .build(parent)
}
#[test]
fn validate_wave_paths() {
    assert!(track_path("/odesza/a-moment-apart"));
    for path in [
        "//host/user",
        "/user/../file",
        "/user/sets/list",
        "/user/track?x=1",
        "/user",
        "user/track",
    ] {
        assert!(!track_path(path));
    }
}
#[test]
fn validate_links() {
    let make = |path: &str| {
        entry(
            &json!({"path":path,"title":"Track","artist":"Artist","art":"https://other.invalid/img.jpg"}),
        )
    };
    let track = make("/oblimusic/hold-it").unwrap();
    assert!(track["art"].is_null());
    assert_eq!(track["collection"], false);
    assert_eq!(make("/odesza/sets/in-return").unwrap()["collection"], true);
    for s in [
        "//another.host/path",
        "/user/../file",
        "/a/b?url=x",
        "/u/sets/c/d",
        "/only-user",
    ] {
        assert!(make(s).is_none())
    }
}

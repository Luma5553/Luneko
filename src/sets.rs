use serde_json::{Value, json};
use tao::{event_loop::EventLoopProxy, window::Window};
use wry::{NewWindowResponse, WebView};

pub fn slug(s: &str) -> bool {
    !s.is_empty()
        && s.len() <= 200
        && s.bytes()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'-' | b'_'))
}

pub fn collect(
    parent: &Window,
    context: &mut wry::WebContext,
    profile: &str,
    token: u64,
    proxy: EventLoopProxy<String>,
) -> wry::Result<WebView> {
    let path = format!("/{profile}/sets");
    let url = format!("https://soundcloud.com{path}");
    let destination = url.clone();
    crate::network::builder(context)
        .with_url(url)
        .with_autoplay(false)
        .with_incognito(true)
        .with_navigation_handler(move |s| s.trim_end_matches('/') == destination)
        .with_new_window_req_handler(|_, _| NewWindowResponse::Deny)
        .with_initialization_script(include_str!("../ui/public-sets.js"))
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
            let items = rows
                .iter()
                .take(120)
                .filter_map(|row| {
                    let key = row["key"].as_str().filter(|s| slug(s))?;
                    let title = row["title"]
                        .as_str()
                        .unwrap_or(key)
                        .chars()
                        .take(200)
                        .collect::<String>();
                    let art = row["art"].as_str().filter(|s| {
                        s.len() < 1000
                            && url::Url::parse(s).is_ok_and(|u| {
                                u.scheme() == "https"
                                    && u.host_str().is_some_and(|h| h.ends_with(".sndcdn.com"))
                            })
                    });
                    Some(json!({"key":key,"title":title,"art":art}))
                })
                .collect::<Vec<_>>();
            let done = payload["done"].as_bool().unwrap_or(false);
            let valid = payload["valid"].as_bool().unwrap_or(false);
            let _ = proxy.send_event(format!(
                "window.receiveSets({token},{},{done},{valid})",
                json!(items)
            ));
            if done {
                let _ = proxy.send_event(format!("done:{token}"));
            }
        })
        .build(parent)
}
#[test]
fn public_paths() {
    assert!(slug("artist-name_1"));
    for bad in ["", "../x", "person/likes", "foo?bar", "@evil", "a.b"] {
        assert!(!slug(bad))
    }
}

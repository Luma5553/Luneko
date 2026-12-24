use std::{fs, path::Path, sync::OnceLock};
use wry::{ProxyConfig, ProxyEndpoint, WebContext, WebViewBuilder};

// WebView2 chooses the transport when the browser process starts. Use the
// same immutable configuration for the player, island and public pages.
static ACTIVE: OnceLock<Connection> = OnceLock::new();
#[derive(Default)]
struct Connection {
    proxy: Option<ProxyConfig>,
    address: String,
}

fn parse(address: &str) -> Option<Connection> {
    if address.is_empty() {
        return Some(Connection::default());
    }
    let (kind, endpoint) = address.split_once("://")?;
    let (host, port) = endpoint.rsplit_once(':')?;
    // Wry builds browser arguments from these strings. Accept only a plain
    // ASCII hostname, IPv4 address or bracketed IPv6 and a decimal port.
    if host.starts_with('[') && host.ends_with(']') {
        host[1..host.len() - 1].parse::<std::net::Ipv6Addr>().ok()?;
    } else if host.len() > 253
        || host.split('.').any(|label| {
            label.is_empty()
                || label.len() > 63
                || label.starts_with('-')
                || label.ends_with('-')
                || !label
                    .bytes()
                    .all(|c| c.is_ascii_alphanumeric() || c == b'-')
        })
        || (host.bytes().all(|c| c.is_ascii_digit() || c == b'.')
            && host.parse::<std::net::Ipv4Addr>().is_err())
    {
        return None;
    }
    if !port.bytes().all(|c| c.is_ascii_digit()) || port.len() > 5 || port.parse::<u16>().ok()? == 0
    {
        return None;
    }
    let endpoint = ProxyEndpoint {
        host: host.to_owned(),
        port: port.to_owned(),
    };
    let proxy = match kind {
        "http" => ProxyConfig::Http(endpoint),
        "socks5" => ProxyConfig::Socks5(endpoint),
        _ => return None,
    };
    Some(Connection {
        proxy: Some(proxy),
        address: address.to_owned(),
    })
}

pub fn init(path: &Path) -> String {
    let c = ACTIVE.get_or_init(|| {
        fs::read_to_string(path)
            .ok()
            .and_then(|s| parse(s.trim()))
            .unwrap_or_default()
    });
    format!(
        "if (window === top && location.origin === 'https://luma.localhost') window.lumaAddress = {};",
        serde_json::json!(c.address)
    )
}

pub fn builder(context: &mut WebContext) -> WebViewBuilder<'_> {
    let builder = WebViewBuilder::new_with_web_context(context);
    match ACTIVE.get().and_then(|c| c.proxy.clone()) {
        Some(config) => builder.with_proxy_config(config),
        None => builder,
    }
}

pub fn restart(path: &Path, address: &str) -> std::io::Result<()> {
    let c = parse(address).ok_or(std::io::ErrorKind::InvalidInput)?;
    let exe = std::env::current_exe()?;
    let stage = path.with_extension("tmp");
    fs::write(&stage, c.address)?;
    fs::rename(stage, path)?;
    std::process::Command::new(exe)
        .arg("--network-restart")
        .spawn()?;
    Ok(())
}

#[test]
fn accepts_proxy_endpoints() {
    assert!(parse("").unwrap().proxy.is_none());
    assert!(matches!(
        parse("socks5://127.0.0.1:1080").unwrap().proxy,
        Some(ProxyConfig::Socks5(_))
    ));
    for a in [
        "http://[::1]:8000",
        "http://localhost:3128",
        "http://proxy.example.net:65535",
    ] {
        assert!(matches!(
            parse(a).unwrap().proxy,
            Some(ProxyConfig::Http(_))
        ));
    }
}

#[test]
fn rejects_malformed_proxy_settings() {
    for a in [
        "http://:3128",
        "https://host:80",
        "http://proxy:0",
        "http://user:pass@host:339",
        "socks5://host:65536",
        "http://127.0.0.1:3128 --flag",
        "http://foo --arg:9",
        "http://host/foo:8",
        "http://x:8;direct://",
        "http://999.0.0.1:80",
        "http://[::]:8\n",
    ] {
        assert!(parse(a).is_none(), "{a}");
    }
}

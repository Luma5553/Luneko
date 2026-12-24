use lofty::{prelude::*, probe::Probe};
use serde_json::{Value, json};
use std::{
    borrow::Cow,
    collections::HashMap,
    fs::{self, File},
    hash::{DefaultHasher, Hash, Hasher},
    io::{self, Read, Seek, SeekFrom},
    path::{Path, PathBuf},
};
use wry::http::{Request, Response};
pub type Reply = Response<Cow<'static, [u8]>>;
pub type Library = HashMap<String, PathBuf>;
pub const TYPES: &[&str] = &["mp3", "wav", "ogg", "flac", "m4a", "aac", "opus", "webm"];

pub fn save(path: &Path, library: &Library) -> io::Result<()> {
    let tmp = path.with_extension("tmp");
    fs::write(&tmp, serde_json::to_vec(library)?)?;
    fs::rename(tmp, path)
}

pub fn inspect(path: &Path) -> (String, Value) {
    let mut hasher = DefaultHasher::new();
    path.hash(&mut hasher);
    let id = format!("{:016x}", hasher.finish());
    let mut entry = json!({"id":format!("local-{id}"),"file":id,"title":path.file_stem().unwrap_or_default().to_string_lossy(),"artist":"На компьютере","duration":0});
    if let Ok(audio) = Probe::open(path).and_then(|p| p.read()) {
        entry["duration"] = json!(audio.properties().duration().as_millis());
        if let Some(tag) = audio.primary_tag().or_else(|| audio.first_tag()) {
            if let Some(title) = tag.title() {
                entry["title"] = json!(title)
            }
            if let Some(artist) = tag.artist() {
                entry["artist"] = json!(artist)
            }
            if !tag.pictures().is_empty() {
                entry["art"] = json!(format!("/art/{id}"))
            }
        }
    }
    (id, entry)
}

pub fn lyrics(path: &Path) -> Option<Reply> {
    let sidecar=path.with_extension("lrc");
    let meta=sidecar.symlink_metadata().ok()?;
    if !meta.is_file() || meta.len()>150000 {return None}
    let mut raw=String::new();
    File::open(sidecar).ok()?.take(150001).read_to_string(&mut raw).ok()?;
    if raw.len()>150000 || !raw.contains('[') {return None}
    Response::builder()
        .header("Content-Type","text/plain; charset=utf-8")
        .header("Cache-Control","no-store")
        .header("X-Content-Type-Options","nosniff")
        .body(Cow::Owned(raw.into_bytes())).ok()
}

pub fn cover(path: &Path) -> Option<Reply> {
    let audio = Probe::open(path).ok()?.read().ok()?;
    let tag = audio.primary_tag().or_else(|| audio.first_tag())?;
    let pic = tag.pictures().first()?;
    let mime = pic.mime_type()?.as_str();
    if !matches!(
        mime,
        "image/png" | "image/jpeg" | "image/webp" | "image/gif"
    ) {
        return None;
    }
    Response::builder()
        .header("Content-Type", mime)
        .header("Cache-Control", "private, max-age=3600")
        .body(Cow::Owned(pic.data().to_vec()))
        .ok()
}

fn bounds(header: &str, len: u64) -> Option<(u64, u64)> {
    let (a, b) = header.strip_prefix("bytes=")?.split_once('-')?;
    let last = len.checked_sub(1)?;
    let start = if a.is_empty() {
        len.saturating_sub(b.parse().ok()?)
    } else {
        a.parse().ok()?
    };
    let end = if b.is_empty() || a.is_empty() {
        last
    } else {
        last.min(b.parse().ok()?)
    };
    (start <= end).then_some((start, end.min(start.saturating_add(2 * 1024 * 1024 - 1))))
}

// WebView2 requests byte ranges for playback and seeking. Only serve files picked by the user.
pub fn stream(path: &Path, request: &Request<Vec<u8>>) -> Option<Reply> {
    let mime = match path.extension()?.to_str()?.to_lowercase().as_str() {
        "mp3" => "audio/mpeg",
        "flac" => "audio/flac",
        "m4a" => "audio/mp4",
        "wav" => "audio/wav",
        "aac" => "audio/aac",
        "webm" => "audio/webm",
        "ogg" | "opus" => "audio/ogg",
        _ => return None,
    };
    let mut file = File::open(path).ok()?;
    let len = file.metadata().ok()?.len();
    let mut response = Response::builder()
        .header("Content-Type", mime)
        .header("Accept-Ranges", "bytes")
        .header("Cache-Control", "no-store")
        .header("Cross-Origin-Resource-Policy", "same-origin");
    let (start, size) = if let Some(header) = request.headers().get("Range") {
        let Some((a, b)) = bounds(header.to_str().ok()?, len) else {
            return response
                .status(416)
                .header("Content-Range", format!("bytes */{len}"))
                .body(Cow::Borrowed(&[][..]))
                .ok();
        };
        response = response
            .status(206)
            .header("Content-Range", format!("bytes {a}-{b}/{len}"));
        (a, b - a + 1)
    } else {
        (0, len)
    };
    let mut buf = Vec::new();
    if request.method() != "HEAD" {
        file.seek(SeekFrom::Start(start)).ok()?;
        file.take(size).read_to_end(&mut buf).ok()?;
    }
    response
        .header("Content-Length", size)
        .body(Cow::Owned(buf))
        .ok()
}
#[test]
fn ranges() {
    assert_eq!(bounds("bytes=500-2000", 1000), Some((500, 999)));
    assert_eq!(bounds("bytes=500-", 600), Some((500, 599)));
    assert_eq!(bounds("bytes=-50", 100), Some((50, 99)));
    assert_eq!(bounds("bytes=9999-", 1), None);
    assert_eq!(bounds("bytes=0-", 0), None);
    assert_eq!(bounds("bytes=4-1", 5), None);
    assert_eq!(bounds("bytes=0-", 9000000), Some((0, 2097151)));
}

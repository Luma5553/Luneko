use std::{io::{Read,Write},net::{TcpListener,TcpStream},sync::{Arc,Mutex,atomic::{AtomicBool,Ordering}},thread,time::Duration};
use tao::event_loop::EventLoopProxy;
#[derive(Default)]
pub struct Overlay {
    enabled: Option<Arc<AtomicBool>>,
    data: Arc<Mutex<String>>,
}
impl Drop for Overlay {fn drop(&mut self){self.stop();}}
impl Overlay{
    fn stop(&mut self){
        if let Some(flag)=self.enabled.take(){flag.store(false,Ordering::Release);}
        self.data=Default::default();
    }
    pub fn handle(&mut self,msg:&str,bus:&EventLoopProxy<String>){
        if msg=="obs:off"{self.stop();return;}
        if let Some(json)=msg.strip_prefix("obs:data:"){
            if self.enabled.is_some() && json.len()<800000 && serde_json::from_str::<serde_json::Value>(json).is_ok(){
                *self.data.lock().unwrap()=json.to_owned();
            }
            return;
        }
        let Some(token)=msg.strip_prefix("obs:start:") else{return};
        if token.len()!=32||!token.bytes().all(|c|c.is_ascii_hexdigit()){return;}
        self.stop();
        let Ok(socket)=TcpListener::bind(("127.0.0.1",0)) else {let _=bus.send_event("obsReady('')".into());return};
        let Ok(addr)=socket.local_addr() else{return};
        if socket.set_nonblocking(true).is_err(){return;}
        let path=format!("/{token}/");
        let run=Arc::new(AtomicBool::new(true));
        self.enabled=Some(run.clone());
        let _=bus.send_event(format!("window.obsReady?.('http://{addr}{path}')"));
        let data=self.data.clone();
        thread::spawn(move||{
            let html=include_str!("../ui/mini.html")
                .replace("/motion.js","motion.js").replace("/mini.js","mini.js")
                .replace("</head>",include_str!("../ui/obs.html"));
            while run.load(Ordering::Acquire){
                if let Ok((mut stream,_))=socket.accept(){
                    let _=serve(&mut stream,&path,&addr.to_string(),&html,&data);
                }else{thread::sleep(Duration::from_millis(55));}
            }
        });
    }
}
fn serve(stream:&mut TcpStream,path:&str,host:&str,html:&str,data:&Mutex<String>)->std::io::Result<()>{
    let wait=Some(Duration::from_millis(750));
    stream.set_read_timeout(wait)?;stream.set_write_timeout(wait)?;
    let mut buf=[0;8192];let mut len=0;
    while len<buf.len(){
        let n=stream.read(&mut buf[len..])?;if n==0{return Ok(())}len+=n;
        if buf[..len].windows(4).any(|s|s==b"\r\n\r\n"){break;}
    }
    let req=String::from_utf8_lossy(&buf[..len]);
    let route=req.lines().next().and_then(|line|line.strip_prefix("GET ")).and_then(|line|line.split_whitespace().next()).and_then(|url|url.strip_prefix(path));
    let host_ok=req.lines().any(|line|line.eq_ignore_ascii_case(&format!("host: {host}")));
    let json;
    let (status,mime,text)=match route.filter(|_|host_ok){
        Some("")=>("200 OK","text/html",html),
        Some("motion.js")=>("200 OK","text/javascript",include_str!("../ui/motion.js")),
        Some("stream.js")=>("200 OK","text/javascript",include_str!("../ui/stream.js")),
        Some("mini.js")=>("200 OK","text/javascript",include_str!("../ui/mini.js")),
        Some("state")=>{json=data.lock().unwrap().clone();("200 OK","application/json",if json.is_empty(){"null"}else{json.as_str()})}
        _=>("404 Not Found","text/plain",""),
    };
    write!(stream,"HTTP/1.1 {status}\r\nContent-Type: {mime}; charset=utf-8\r\nReferrer-Policy: no-referrer\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{text}",text.len())
}

#[cfg(test)]
mod tests {
    use super::*;
    fn request(route:&str,host:&str)->String{
        let listener=TcpListener::bind("127.0.0.1:0").unwrap();
        let addr=listener.local_addr().unwrap();
        let mut client=TcpStream::connect(addr).unwrap();
        write!(client,"GET /{route} HTTP/1.1\r\nHost: {host}\r\n\r\n").unwrap();
        let (mut stream,_)=listener.accept().unwrap();
        serve(&mut stream,"/session/","127.0.0.1:4321","<main>",&Mutex::new("{\"empty\":true}".to_owned())).unwrap();
        drop(stream);
        let mut reply=String::new();
        client.read_to_string(&mut reply).unwrap();
        reply
    }
    #[test]
    fn overlay_assets_and_state(){
        let host="127.0.0.1:4321";
        assert!(request("session/",host).ends_with("<main>"));
        assert!(request("session/mini.js",host).contains("changeCover"));
        assert!(request("session/motion.js",host).contains("dressLumi"));
        assert!(request("session/state",host).ends_with("{\"empty\":true}"));
        assert!(request("state",host).contains("404 Not Found"));
        assert!(request("session/state","other").contains("404 Not Found"));
    }
}


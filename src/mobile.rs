use std::{io::{self, Read, Write}, net::{TcpListener,UdpSocket,Ipv4Addr},thread,time::{Instant,Duration},sync::atomic::{AtomicU64,Ordering}};
use tao::event_loop::EventLoopProxy;
static SESSION:AtomicU64=AtomicU64::new(0);

pub fn handle(msg:&str,tx:&EventLoopProxy<String>)->bool {
    if msg=="phone:cancel"{SESSION.fetch_add(1,Ordering::Relaxed);return true;}
    let Some(body)=msg.strip_prefix("phone:share:") else{return false};
    if body.len()>12_000_000||!valid(body.as_bytes()){return true}
    let id=SESSION.fetch_add(1,Ordering::Relaxed)+1;
    let (body,tx)=(body.to_owned(),tx.clone());
    thread::spawn(move||{
        let result=serve(id,&body,&tx);
        if SESSION.load(Ordering::Relaxed)==id{
            let reply=result.unwrap_or_default();
            let _=tx.send_event(format!("window.phoneReply({})",serde_json::to_string(&reply).unwrap()));
        }
    });
    true
}
fn valid(b:&[u8])->bool{
    b.len()>=40&&b.iter().all(|c|c.is_ascii_alphanumeric()||b"+/=".contains(c))
}
fn serve(id:u64,body:&str,tx:&EventLoopProxy<String>)->io::Result<String>{
    let s=UdpSocket::bind("0.0.0.0:0")?;
    s.connect("192.0.2.1:9")?;
    let std::net::IpAddr::V4(ip)=s.local_addr()?.ip() else{return Err(io::ErrorKind::NotConnected.into())};
    if !ip.is_private(){return Err(io::ErrorKind::NotConnected.into())}
    let server=TcpListener::bind((ip,0))?;
    server.set_nonblocking(true)?;
    let port=server.local_addr()?.port();
    let _=tx.send_event(format!("window.phoneReady('{ip}',{port})"));
    let end=Instant::now()+Duration::from_secs(120);
    while Instant::now()<end&&SESSION.load(Ordering::Relaxed)==id{
        if let Ok((mut stream,peer))=server.accept(){
            if !matches!(peer.ip(),std::net::IpAddr::V4(a) if Ipv4Addr::is_private(&a)){continue}
            stream.set_nonblocking(false)?;
            stream.set_read_timeout(Some(Duration::from_secs(4)))?;
            stream.set_write_timeout(Some(Duration::from_secs(8)))?;
            let mut first=[0;4];if stream.read_exact(&mut first).is_err()||&first!=b"LNK1"{continue}
            stream.write_all(&(body.len() as u32).to_be_bytes())?;
            stream.write_all(body.as_bytes())?;
            stream.read_exact(&mut first)?;
            let n=u32::from_be_bytes(first) as usize;
            if !(40..=12_000_000).contains(&n){continue}
            let mut buf=vec![0;n];stream.read_exact(&mut buf)?;
            if valid(&buf){return Ok(String::from_utf8(buf).unwrap())}
        }else{thread::sleep(Duration::from_millis(100))}
    }
    Err(io::ErrorKind::TimedOut.into())
}
#[test]
fn accepts_only_encoded_packets(){
    assert!(valid(&[b'a';60]));assert!(!valid(&[b'\'';60]));assert!(!valid(b"x"));
}

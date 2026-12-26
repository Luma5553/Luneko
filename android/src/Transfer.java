package app.luneko.mobile;
import java.io.*;
import java.net.*;
import java.util.*;
import java.nio.charset.StandardCharsets;
import javax.crypto.*;
import javax.crypto.spec.*;
import java.security.SecureRandom;
import org.json.*;

final class Transfer {
    static final int MAX=12000000;
    static byte[] transform(boolean encrypt,byte[] content,byte[] secret)throws Exception{
        byte[] iv=new byte[12];
        if(encrypt)new SecureRandom().nextBytes(iv);else System.arraycopy(content,0,iv,0,12);
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(encrypt?Cipher.ENCRYPT_MODE:Cipher.DECRYPT_MODE,new SecretKeySpec(secret,"AES"),new GCMParameterSpec(128,iv));
        cipher.updateAAD((encrypt?"android":"desktop").getBytes(StandardCharsets.UTF_8));
        if(!encrypt)return cipher.doFinal(content,12,content.length-12);
        ByteArrayOutputStream out=new ByteArrayOutputStream();out.write(iv);out.write(cipher.doFinal(content));return out.toByteArray();
    }
    static String exchange(String scan,String payload)throws Exception{
        String[] parts=scan.split(":");
        if(parts.length!=4||!parts[0].equals("LNK1")||!parts[1].matches("[0-9]{1,3}([.][0-9]{1,3}){3}"))throw new IOException();
        InetAddress addr=InetAddress.getByName(parts[1]);
        int port=Integer.parseInt(parts[2]);
        byte[] key=Base64.getDecoder().decode(parts[3]);
        if(!addr.isSiteLocalAddress()||port<1024||key.length!=32)throw new IOException();
        try(Socket s=new Socket()){
            s.connect(new InetSocketAddress(addr,port),6000);s.setSoTimeout(12000);
            DataInputStream in=new DataInputStream(s.getInputStream());DataOutputStream out=new DataOutputStream(s.getOutputStream());
            out.writeBytes("LNK1");int n=in.readInt();
            if(n<40||n>MAX)throw new IOException();
            byte[] buf=new byte[n];in.readFully(buf);
            String plain=new String(transform(false,Base64.getDecoder().decode(buf),key),StandardCharsets.UTF_8);
            if(new JSONObject(plain).optInt("version")!=1)throw new IOException();
            byte[] response=Base64.getEncoder().encode(transform(true,payload.getBytes(StandardCharsets.UTF_8),key));
            if(response.length>MAX)throw new IOException();
            out.writeInt(response.length);out.write(response);out.flush();return plain;
        }
    }
    static void run(Main m,String code,String content,boolean settings){
        m.lib.message("Подключаюсь к ПК…");
        new Thread(()->{
            try{
                JSONObject doc=new JSONObject(exchange(code,content));
                m.runOnUiThread(()->{
                    if(m.isDestroyed())return;
                    try{merge(m,doc,settings);}
                    catch(Exception ex){m.lib.message("Ошибка формата данных");}
                });
            }catch(Exception e){m.lib.message("Нет связи с ПК. Проверь Wi-Fi, VPN и срок действия QR");}
        }).start();
    }
    static JSONObject song(JSONObject t)throws Exception{
        String uri=t.optString("uri");
        if(uri.length()>550||uri.endsWith("/likes")||!uri.matches("https://soundcloud[.]com/[a-zA-Z0-9_-]+/(sets/)?[a-zA-Z0-9_-]+"))return null;
        String title=t.getString("title"),artist=t.getString("artist"),art=t.optString("art");
        return new JSONObject().put("uri",uri).put("title",title.substring(0,Math.min(title.length(),240)))
            .put("artist",artist.substring(0,Math.min(artist.length(),140))).put("art",Covers.valid(art)?art:"");
    }
    static void merge(Main m,JSONObject doc,boolean settings)throws Exception{
        Library l=m.lib;
        Map<String,JSONObject> byUrl=new LinkedHashMap<>();
        for(JSONObject t:l.songs)byUrl.put(t.getString("uri"),t);
        JSONArray incoming=doc.getJSONArray("lists"),likes=doc.getJSONArray("likes"),mixes=new JSONArray();
        for(int i=-1;i<incoming.length();i++){
            JSONArray group=i<0?likes:incoming.getJSONObject(i).getJSONArray("items");
            JSONArray uris=new JSONArray();
            for(int j=0;j<group.length();j++){
                JSONObject row=song(group.getJSONObject(j));if(row==null)continue;
                String u=row.getString("uri");uris.put(u);
                byUrl.putIfAbsent(u,row);
                if(i<0)byUrl.get(u).put("liked",true);
            }
            if(i>=0&&uris.length()>0)mixes.put(new JSONObject().put("name",incoming.getJSONObject(i).getString("name")).put("items",uris));
        }
        HashSet<String> existing=new HashSet<>();for(JSONObject t:l.songs)existing.add(t.getString("uri"));
        for(String url:byUrl.keySet())if(!existing.contains(url))l.songs.add(byUrl.get(url));
        if(l.index<0&&!l.songs.isEmpty())l.index=0;
        l.listening.total=Math.max(l.listening.total,Math.min(1000000000000L,doc.optLong("total")));
        String accent=doc.optString("accent");
        if(settings){
            if(doc.has("eq")&&doc.optJSONArray("eq")!=null)m.command("equalizer",doc.getJSONArray("eq").toString());
            m.command("speed",String.valueOf(Math.round(doc.optDouble("speed",1)*100)));
            if(accent.matches("#[a-fA-F0-9]{6}"))m.command("theme","custom");
        }
        l.save();
        m.web.evaluateJavascript("mergeDesktop("+mixes+","+JSONObject.quote(settings?accent:"")+")",null);
        l.message("Обмен завершён · библиотека обновлена");
    }
}

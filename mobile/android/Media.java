package org.stream.audio;

import android.content.Context;
import android.net.Uri;
import java.io.*;
import java.net.*;
import java.util.concurrent.*;
import org.json.*;

final class Media {
    private final File root;
    private final ConcurrentMap<String,HttpURLConnection> jobs=new ConcurrentHashMap<>();
    private final String magazine;
    Media(Context context){
        String origin="";
        try(BufferedReader reader=new BufferedReader(new InputStreamReader(context.getAssets().open("audio-origin.txt"),"UTF-8"))){
            String line=reader.readLine();
            if(line!=null && line.startsWith("https://"))origin=line;
        }catch(IOException ignored){}
        magazine=origin;
        root=new File(context.getNoBackupFilesDir(),"Audio");
        root.mkdirs();
        File[] old=root.listFiles(f->f.getName().endsWith(".part") && f.lastModified()<System.currentTimeMillis()-86400000L);
        if(old!=null) for(File f:old)f.delete();
    }
    private URL remote(String source)throws IOException{
        URL u=new URL(source);
        String h=u.getHost();
        if(!"https".equals(u.getProtocol())||u.getPort()!=-1||u.getUserInfo()!=null||
           !((!magazine.isEmpty() && source.startsWith(magazine+"/") &&
              source.substring(magazine.length()).matches("/volume_[0-9]+/[A-Za-z0-9_-]+_s[.]mp3")) ||
             h.equals("chinesegospelchurch.net")||h.endsWith(".fhl.net")||h.equals("ebible.org")||h.endsWith(".ebible.org")))
            throw new IOException("invalid audio source");
        return u;
    }
    private File file(String id)throws IOException{
        if(!id.matches("pod-[a-f0-9]{18}|(b|web)-[0-9]{1,2}-[0-9]{1,3}"))throw new IOException("invalid id");
        File m4a=new File(root,id+".m4a");
        return m4a.exists()?m4a:new File(root,id+".mp3");
    }
    String playlist(JSONObject data)throws Exception{
        JSONArray items=data.getJSONArray("items");
        if(items.length()>4096)throw new IOException();
        for(int i=0;i<items.length();i++){
            JSONObject track=items.getJSONObject(i);
            String source=track.getString("url");
            if(source.isEmpty())continue;
            if(source.equals("offline"))track.put("url",Uri.fromFile(file(track.getString("id"))).toString());
            else if(source.equals("media/welcome.mp3")||source.equals("media/travel.mp3")){
                track.put("url","asset:///"+source);
            }else remote(source);
        }
        return data.toString();
    }
    JSONObject preview(String ip,String rev,android.content.res.AssetManager assets)throws Exception{
        if(!ip.matches("(10\\.|192\\.168\\.|172\\.(1[6-9]|2[0-9]|3[01])\\.)[0-9.]+")||!rev.matches("[a-f0-9]{0,64}"))throw new IOException();
        String[] parts=ip.split("\\.",-1);
        if(parts.length!=4)throw new IOException();
        for(String p:parts)if(!p.matches("0|[1-9][0-9]{0,2}")||Integer.parseInt(p)>255)throw new IOException();
        // Plain local TCP only for read-only, signed development assets.
        try(Socket sock=new Socket()){
            sock.connect(new InetSocketAddress(ip,4317),3200);
            sock.setSoTimeout(4000);
            sock.getOutputStream().write(("GET /live/"+rev+" HTTP/1.0\r\nHost: "+ip+"\r\nConnection: close\r\n\r\n").getBytes("US-ASCII"));
            ByteArrayOutputStream bytes=new ByteArrayOutputStream();
            try(InputStream in=sock.getInputStream()){
                byte[] buf=new byte[8192];int n;
                while((n=in.read(buf))!=-1){bytes.write(buf,0,n);if(bytes.size()>2000000)throw new IOException();}
            }
            String response=bytes.toString("UTF-8");
            if(response.startsWith("HTTP/1.1 304"))return null;
            if(!response.startsWith("HTTP/1.1 200"))throw new IOException();
            JSONObject update=new JSONObject(response.substring(response.indexOf("\r\n\r\n")+4));
            try(DataInputStream input=new DataInputStream(assets.open("reload-spki.der"))){
                byte[] pub=new byte[input.available()];input.readFully(pub);
                java.security.Signature verifier=java.security.Signature.getInstance("SHA256withRSA");
                verifier.initVerify(java.security.KeyFactory.getInstance("RSA").generatePublic(new java.security.spec.X509EncodedKeySpec(pub)));
                verifier.update(update.getString("script").getBytes("UTF-8"));
                if(!verifier.verify(android.util.Base64.decode(update.getString("signature"),0)))throw new IOException();
            }
            return update;
        }
    }
    void cancel(String id){
        HttpURLConnection conn=jobs.remove(id);
        if(conn!=null)new Thread(conn::disconnect).start();
    }
    String request(String op,JSONObject data)throws Exception{
        if(op.equals("list")){
            JSONArray list=new JSONArray();
            File[] files=root.listFiles();
            if(files!=null)for(File f:files)if((f.getName().endsWith(".mp3")||f.getName().endsWith(".m4a"))&&f.length()>1024)
                list.put(f.getName().replace(".mp3","").replace(".m4a",""));
            return list.toString();
        }
        boolean lookup=op.equals("lookup");
        String id=data.optString("id");
        File dest=lookup?null:file(id);
        if(op.equals("remove")){
            if(dest.exists()&&!dest.delete())throw new IOException();
            return "";
        }
        URL url=remote(data.getString("url"));
        if(lookup&&(!url.getHost().equals("bible.fhl.net")||!url.getPath().equals("/json/au.php")))throw new IOException();
        for(int hop=0;hop<5;hop++){
            HttpURLConnection conn=(HttpURLConnection)url.openConnection();
            conn.setConnectTimeout(12000);
            conn.setReadTimeout(35000);
            conn.setInstanceFollowRedirects(false);
            conn.setRequestProperty("Accept-Encoding","identity");
            if(!lookup&&jobs.putIfAbsent(id,conn)!=null)throw new IOException();
            File part=null;
            try{
                int status=conn.getResponseCode();
                if(status>=300&&status<400){url=remote(new URL(url,conn.getHeaderField("Location")).toString());continue;}
                if(status!=200)throw new IOException();
                ByteArrayOutputStream info=lookup?new ByteArrayOutputStream():null;
                if(!lookup)part=File.createTempFile("stream_",".part",root);
                long size=0;
                try(InputStream in=conn.getInputStream();OutputStream out=lookup?info:new BufferedOutputStream(new FileOutputStream(part))){
                    byte[] block=new byte[32768];
                    int n;
                    while((n=in.read(block))!=-1){
                        size+=n;
                        if(size>(lookup?512000:268435456)||Thread.interrupted()||(!lookup&&jobs.get(id)!=conn))throw new IOException();
                        out.write(block,0,n);
                    }
                }
                if(lookup)return info.toString("UTF-8");
                if(size<1024||(conn.getContentLengthLong()>0&&size!=conn.getContentLengthLong()))throw new IOException();
                try(InputStream h=new FileInputStream(part)){
                    int a=h.read(),b=h.read(),c=h.read();
                    h.read();
                    boolean m4a=h.read()=='f'&&h.read()=='t'&&h.read()=='y'&&h.read()=='p';
                    if(m4a)dest=new File(root,id+".m4a");
                    if(!m4a&&!(a=='I'&&b=='D'&&c=='3')&&!(a==255&&(b&224)==224))throw new IOException();
                }
                if(jobs.get(id)!=conn||!part.renameTo(dest))throw new IOException();
                return "";
            }finally{
                if(part!=null)part.delete();
                if(!lookup)jobs.remove(id,conn);
                conn.disconnect();
            }
        }
        throw new IOException();
    }
}

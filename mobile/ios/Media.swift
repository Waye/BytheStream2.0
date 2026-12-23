import Foundation
import Security

final class Media: NSObject, URLSessionTaskDelegate, @unchecked Sendable {
    // Only the main queue mutates tasks. Download delegates use immutable paths and FileManager.default.
    #if DEBUG
    func preview(_ ip:String,_ id:String,_ done:@escaping (Data?,String)->Void) throws {
        let parts=ip.split(separator:".",omittingEmptySubsequences:false).compactMap{UInt8($0)}
        guard parts.count==4, parts.map({String($0)}).joined(separator:".")==ip,
              parts[0]==10 || (parts[0]==192 && parts[1]==168) || (parts[0]==172 && (16...31).contains(parts[1])),
              id.range(of:"^[a-f0-9]{0,64}$",options:.regularExpression) != nil,
              let endpoint=URL(string:"http://\(ip):4317/live/\(id)"),
              let file=Bundle.main.url(forResource:"reload-pkcs1",withExtension:"der",subdirectory:"Site")
              else { throw URLError(.badURL) }
        let attrs:[CFString:Any]=[kSecAttrKeyType:kSecAttrKeyTypeRSA,kSecAttrKeyClass:kSecAttrKeyClassPublic]
        guard let pub=SecKeyCreateWithData(try Data(contentsOf:file) as CFData,attrs as CFDictionary,nil)
              else { throw URLError(.badURL) }
        network.dataTask(with:URLRequest(url:endpoint,cachePolicy:.reloadIgnoringLocalCacheData,timeoutInterval:4)){ data,res,_ in
            var updated:Data?, result=""
            if (res as? HTTPURLResponse)?.statusCode==200, let data, data.count<2000000,
               let json=try? JSONDecoder().decode([String:String].self,from:data),
               let script=json["script"]?.data(using:.utf8), let sig=Data(base64Encoded:json["signature"] ?? ""),
               SecKeyVerifySignature(pub,.rsaSignatureMessagePKCS1v15SHA256,script as CFData,sig as CFData,nil){
                updated=script; result=json["id"] ?? ""
            } else if (res as? HTTPURLResponse)?.statusCode != 304 {result="unavailable"}
            DispatchQueue.main.async { [updated,result] in done(updated,result) }
        }.resume()
    }
    #endif
    private let files = FileManager.default
    private let root = FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0].appendingPathComponent("Audio")
    private lazy var network: URLSession = {
        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForResource = 180
        config.httpCookieStorage = nil
        return URLSession(configuration:config,delegate:self,delegateQueue:nil)
    }()
    private var tasks: [String:URLSessionTask] = [:]
    private let magazine:String = {
        guard let file = Bundle.main.url(forResource:"audio-origin",withExtension:"txt",subdirectory:"Site"),
              let base = try? String(contentsOf:file,encoding:.utf8), base.hasPrefix("https://") else { return "" }
        return base
    }()
    private func remote(_ source: String) throws -> URL {
        let article = !magazine.isEmpty && source.hasPrefix(magazine+"/") &&
            String(source.dropFirst(magazine.count)).range(of:"^/volume_[0-9]+/[A-Za-z0-9_-]+_s[.]mp3$",options:.regularExpression) != nil
        guard let u = URL(string:source), u.scheme == "https", let h = u.host?.lowercased(),
              u.user == nil, u.password == nil, u.port == nil,
              article || ["chinesegospelchurch.net","ebible.org","bible.fhl.net"].contains(h)
              || h.hasSuffix(".fhl.net") || h.hasSuffix(".ebible.org") else { throw URLError(.badURL) }
        return u
    }
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler((try? remote(request.url?.absoluteString ?? "")) == nil ? nil : request)
    }
    private func file(_ id:String) throws -> URL {
        guard id.range(of:"^(pod-[a-f0-9]{18}|(b|web)-[0-9]{1,2}-[0-9]{1,3})$",options:.regularExpression) != nil else { throw URLError(.badURL) }
        let aac = root.appendingPathComponent(id+".m4a")
        return files.fileExists(atPath:aac.path) ? aac : root.appendingPathComponent(id+".mp3")
    }
    func list() throws -> String {
        try files.createDirectory(at:root,withIntermediateDirectories:true)
        var dir = root, values = URLResourceValues()
        values.isExcludedFromBackup = true
        try dir.setResourceValues(values)
        let ids = try files.contentsOfDirectory(atPath:root.path).filter { $0.hasSuffix(".mp3") || $0.hasSuffix(".m4a") }.map { String($0.dropLast(4)) }
        return String(decoding:try JSONEncoder().encode(ids),as:UTF8.self)
    }
    func change(_ op:String,_ data:[String:Any]) throws {
        let id = data["id"] as? String ?? ""
        let target = try file(id)
        if op == "cancel" { tasks[id]?.cancel() }
        else if files.fileExists(atPath:target.path) { try files.removeItem(at:target) }
    }
    func playlist(_ data:[String:Any]) throws -> String {
        guard var items = data["items"] as? [[String:Any]], items.count <= 4096 else { throw URLError(.badURL) }
        for i in items.indices {
            let source = items[i]["url"] as? String ?? ""
            let id = items[i]["id"] as? String ?? ""
            switch source {
            case "": continue
            case "media/welcome.mp3","media/travel.mp3":
                items[i]["url"] = Bundle.main.resourceURL!.appendingPathComponent("Site/"+source).absoluteString
            case "offline": items[i]["url"] = try file(id).absoluteString
            default: items[i]["url"] = try remote(source).absoluteString
            }
        }
        var q = data
        q["items"] = items
        return String(decoding:try JSONSerialization.data(withJSONObject:q),as:UTF8.self)
    }
    func fetch(_ op:String,_ data:[String:Any],_ reply:@escaping (Any?,String?)->Void) throws {
        let url = try remote(data["url"] as? String ?? "")
        if op == "lookup" {
            guard url.host == "bible.fhl.net",url.path == "/json/au.php" else { throw URLError(.badURL) }
            network.dataTask(with:url) { bytes,res,_ in
                DispatchQueue.main.async {
                    if let bytes,bytes.count<512000,(res as? HTTPURLResponse)?.statusCode == 200 {
                        reply(String(decoding:bytes,as:UTF8.self),nil)
                    } else { reply(nil,"无法加载章节") }
                }
            }.resume()
            return
        }
        let id = data["id"] as? String ?? ""
        let dest = try file(id)
        guard tasks[id] == nil else { throw URLError(.cancelled) }
        let job = network.downloadTask(with:url) { local,res,error in
            do {
                guard let local, error == nil,(res as? HTTPURLResponse)?.statusCode == 200,
                      let size = try local.resourceValues(forKeys:[.fileSizeKey]).fileSize, size>1024,size<268435456
                      else { throw URLError(.badServerResponse) }
                let h = try FileHandle(forReadingFrom:local)
                defer { try? h.close() }
                let bytes = [UInt8](h.readData(ofLength:12))
                let aac = bytes.count == 12 && Array(bytes[4..<8]) == [102,116,121,112]
                guard bytes.count==12, aac || bytes.starts(with:[73,68,51]) || (bytes[0]==255 && bytes[1]&224==224) else { throw URLError(.cannotDecodeRawData) }
                try self.files.moveItem(at:local,to:aac ? dest.deletingPathExtension().appendingPathExtension("m4a") : dest)
                DispatchQueue.main.async { self.tasks[id]=nil; reply("",nil) }
            } catch { DispatchQueue.main.async { self.tasks[id]=nil; reply(nil,"下载失败") } }
        }
        tasks[id] = job
        job.resume()
    }
}

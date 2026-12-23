import UIKit
import WebKit
import MediaPlayer

#if !targetEnvironment(simulator)
#error("This target is only for iOS Simulator")
#endif

// These are bundled Expo Web assets. Keep navigation and native playback local to the test target.
final class LocalSite: NSObject, WKURLSchemeHandler {
    private let root = Bundle.main.resourceURL!.appendingPathComponent("Site", isDirectory: true)
    private let types = ["html":"text/html", "js":"text/javascript", "css":"text/css", "jpg":"image/jpeg",
                         "jpeg":"image/jpeg", "png":"image/png", "bts":"application/json", "ttf":"font/ttf",
                         "json":"application/json", "woff":"font/woff", "woff2":"font/woff2"]
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, url.host == "app" else {
            task.didFailWithError(URLError(.badURL)); return
        }
        var file = root.appendingPathComponent(url.path).standardizedFileURL
        if url.path == "/" || file.pathExtension.isEmpty { file = root.appendingPathComponent("index.html") }
        guard file.path.hasPrefix(root.path + "/"), let content = try? Data(contentsOf: file) else {
            task.didFailWithError(URLError(.fileDoesNotExist)); return
        }
        let mime = types[file.pathExtension.lowercased()] ?? "application/octet-stream"
        task.didReceive(URLResponse(url: url, mimeType: mime, expectedContentLength: content.count,
                                    textEncodingName: mime.hasPrefix("text/") ? "utf-8" : nil))
        task.didReceive(content)
        task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

@main
final class SimulatorHost: UIResponder, UIApplicationDelegate, WKScriptMessageHandlerWithReply, WKNavigationDelegate {
    var window: UIWindow?
    private let status = UILabel()
    private let start = UIButton(type: .system)
    private var browser: WKWebView!
    private var timer: Timer?
    private let audioIDs = ["_welcome", "11_li_s"]
    private let log = FileManager.default.urls(for:.documentDirectory,in:.userDomainMask)[0].appendingPathComponent("playback.jsonl")
    private var hasPlayed = false
    private var ticks = 0
    private var errorMessage = ""
    private var lastPhase = ""
    private var independentTest = false
    private var captures = Set<String>()

    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey:Any]?) -> Bool {
        let vc = UIViewController()
        let window = UIWindow(frame: UIScreen.main.bounds)
        self.window = window
        window.rootViewController = vc
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(LocalSite(), forURLScheme: "stream-preview")
        config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name:"playback")
        config.allowsInlineMediaPlayback = true
        browser = WKWebView(frame:.zero,configuration:config)
        browser.navigationDelegate = self
        browser.scrollView.contentInsetAdjustmentBehavior = .never
        let bar = UIStackView(arrangedSubviews:[status,start])
        bar.axis = .horizontal
        bar.spacing = 6
        status.font = .monospacedDigitSystemFont(ofSize:12, weight:.regular)
        status.textColor = .white
        status.text = "模拟器 · 正在启动"
        status.adjustsFontSizeToFitWidth = true
        start.setTitle("试播本地录音",for:.normal)
        start.setTitleColor(UIColor(red:1,green:0.74,blue:0.53,alpha:1),for:.normal)
        start.titleLabel?.font = .systemFont(ofSize:14, weight:.semibold)
        start.addTarget(self,action:#selector(toggle),for:.touchUpInside)
        vc.view.backgroundColor = UIColor(red:0.05,green:0.18,blue:0.25,alpha:1)
        vc.overrideUserInterfaceStyle = .light
        for v in [browser!,bar] { v.translatesAutoresizingMaskIntoConstraints=false; vc.view.addSubview(v) }
        let safe = vc.view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
          browser.topAnchor.constraint(equalTo:safe.topAnchor),browser.leadingAnchor.constraint(equalTo:safe.leadingAnchor),
          browser.trailingAnchor.constraint(equalTo:safe.trailingAnchor), browser.bottomAnchor.constraint(equalTo:bar.topAnchor),
          bar.leadingAnchor.constraint(equalTo:safe.leadingAnchor,constant:12),bar.trailingAnchor.constraint(equalTo:safe.trailingAnchor,constant:-12),
          bar.bottomAnchor.constraint(equalTo:safe.bottomAnchor),bar.heightAnchor.constraint(equalToConstant:40)
        ])
        window.makeKeyAndVisible()
        browser.load(URLRequest(url:URL(string:"stream-preview://app/")!))
        try? Data().write(to: log)
        timer = Timer.scheduledTimer(withTimeInterval:1,repeats:true) { [weak self] _ in self?.sample() }
        return true
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let url = action.request.url
        decisionHandler(url?.scheme=="stream-preview" && url?.host=="app" ? .allow : .cancel)
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        status.text = "模拟器 · 本机期刊"
    }
    @objc private func toggle() {
        if independentTest {
            let playing=MPNowPlayingInfoCenter.default().nowPlayingInfo?[MPNowPlayingInfoPropertyPlaybackRate] as? Double ?? 0
            try? StreamPlayer.shared.command(playing>0 ? "pause":"play","")
            return
        }
        browser.evaluateJavaScript("window.streamTestPlayback?.()") { result, err in
            if err != nil || !(result as? Bool ?? false) {
                // Keep the native audio probe available if the preview renderer fails.
                let entries = [
                    ["id":"welcome","title":"欢迎来到溪水旁","author":"溪水旁编辑部","art":"lyre","url":"preview-audio:0"],
                    ["id":"85:11_li_s","title":"西班牙游记","author":"陈力","art":"lyre","url":"preview-audio:1"]
                ]
                do {
                    let json=try JSONSerialization.data(withJSONObject:["token":"native-check","index":0,"items":entries] as [String:Any])
                    try StreamPlayer.shared.command("load",self.mapURLs(String(decoding:json,as:UTF8.self)))
                    self.independentTest=true
                } catch { self.errorMessage=error.localizedDescription }
            }
        }
    }
    // Save the app viewport only, never the desktop, notifications, accounts, or other apps.
    private func recordViewIfNeeded() {
        guard UIApplication.shared.applicationState == .active,
              let path=browser.url?.path, ["/","/listen","/bible"].contains(path),
              !browser.isLoading, !captures.contains(path) else { return }
        captures.insert(path)
        let title=path=="/" ? "home":String(path.dropFirst())
        DispatchQueue.main.asyncAfter(deadline:.now()+3) {
            guard self.browser.url?.path==path,UIApplication.shared.applicationState == .active else {
                self.captures.remove(path);return
            }
            self.browser.takeSnapshot(with:nil) { image,_ in
                guard let bytes=image?.pngData() else { return }
                try? bytes.write(to:self.log.deletingLastPathComponent().appendingPathComponent("stream-"+title+".png"),options:.atomic)
            }
        }
    }
    private func mapURLs(_ json:String) throws -> String {
        guard var playlist=try JSONSerialization.jsonObject(with:Data(json.utf8)) as? [String:Any],
              var items=playlist["items"] as? [[String:Any]] else { throw URLError(.badURL) }
        for i in items.indices {
            guard let path = items[i]["url"] as? String else {throw URLError(.badURL)}
            if path.isEmpty { continue }
            if let index = ["preview-audio:0","preview-audio:1"].firstIndex(of:path),
               let file = Bundle.main.url(forResource:audioIDs[index],withExtension:"mp3"){
                items[i]["url"] = file.absoluteString
            } else {
                guard let url=URL(string:path),url.scheme=="https",let host=url.host,
                      host=="chinesegospelchurch.net" || host=="ebible.org" || host.hasSuffix(".fhl.net")
                else {throw URLError(.unsupportedURL)}
            }
        }
        playlist["items"]=items
        return String(decoding:try JSONSerialization.data(withJSONObject:playlist),as:UTF8.self)
    }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?,String?)->Void) {
        guard message.frameInfo.isMainFrame,message.frameInfo.request.url?.host=="app",
              let info=message.body as? [String:String],let op=info["op"] else {replyHandler(nil,"Unavailable");return}
        let player=StreamPlayer.shared, value=info["data"] ?? ""
        do {
            switch op {
            case "book":
                let folder=Bundle.main.resourceURL!.appendingPathComponent("Site/assets/lib/scripture/text")
                guard let id=Int(value), (1...66).contains(id),
                      let book=try FileManager.default.contentsOfDirectory(at:folder,includingPropertiesForKeys:nil)
                        .first(where:{$0.pathExtension=="bts" && $0.lastPathComponent.hasPrefix(String(format:"book%02d.",id))})
                else {throw URLError(.fileDoesNotExist)}
                replyHandler(try String(contentsOf:book,encoding:.utf8),nil)
                return
            case "state","session":replyHandler(player.snapshot(includeQueue:op=="session"),nil);return
            case "diagnostic":errorMessage=value;print("Preview JS",value)
            case "load","queue":try player.command(op,mapURLs(value))
            case "play","pause","seek","stop":try player.command(op,value)
            default:throw URLError(.unsupportedURL)
            }
            replyHandler("ok",nil)
        } catch { replyHandler(nil,error.localizedDescription) }
    }
    func applicationDidEnterBackground(_ application:UIApplication){ sample() }
    func applicationDidBecomeActive(_ application:UIApplication){ sample() }
    private func sample() {
        recordViewIfNeeded()
        let raw=StreamPlayer.shared.snapshot()
        let phase=UIApplication.shared.applicationState == .background ? "background" : UIApplication.shared.applicationState == .active ? "active":"inactive"
        guard var data=(try? JSONSerialization.jsonObject(with:Data(raw.utf8))) as? [String:Any] else {
            if !errorMessage.isEmpty { status.text=errorMessage }
            return
        }
        let playing=data["playing"] as? Bool ?? false, pos=data["position"] as? Double ?? 0
        let now=MPNowPlayingInfoCenter.default().nowPlayingInfo
        data["phase"]=phase
        data["source"]=independentTest ? "native-probe":"app-controller"
        data["time"]=Date().timeIntervalSince1970
        data["systemTitle"]=now?[MPMediaItemPropertyTitle] as? String ?? ""
        data["systemRate"]=now?[MPNowPlayingInfoPropertyPlaybackRate] as? Double ?? 0
        data["systemArtwork"]=now?[MPMediaItemPropertyArtwork] is MPMediaItemArtwork
        data["systemArtist"]=now?[MPMediaItemPropertyArtist] as? String ?? ""
        data["systemDuration"]=now?[MPMediaItemPropertyPlaybackDuration] as? Double ?? 0
        let commands=MPRemoteCommandCenter.shared()
        data["commandsEnabled"]=["pause":commands.pauseCommand.isEnabled,"play":commands.playCommand.isEnabled,
          "seek":commands.changePlaybackPositionCommand.isEnabled,"next":commands.nextTrackCommand.isEnabled,
          "previous":commands.previousTrackCommand.isEnabled]
        let title=data["systemTitle"] as? String ?? ""
        if phase=="active" {
            status.text="原生音频 · "+title+" "+String(format:"%02d:%02d",Int(pos)/60,Int(pos)%60)
            start.setTitle(playing ? "暂停":"继续播放",for:.normal)
        }
        if ticks < 1200 && (playing || hasPlayed || phase != lastPhase),
           let bytes=try? JSONSerialization.data(withJSONObject:data),let handle=try? FileHandle(forWritingTo:log) {
            defer {try? handle.close()}
            _ = try? handle.seekToEnd()
            try? handle.write(contentsOf:bytes+Data([10]))
            ticks+=1
        }
        lastPhase=phase;hasPlayed=playing
    }
}

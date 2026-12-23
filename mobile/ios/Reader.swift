import UIKit
import CoreHaptics
import WebKit
import MediaPlayer
final class LocalSite: NSObject, WKURLSchemeHandler {
    static var liveScript: Data?
    private let root = Bundle.main.resourceURL!.appendingPathComponent("Site", isDirectory: true)
    private let types = ["html":"text/html", "js":"text/javascript", "css":"text/css", "jpg":"image/jpeg",
                         "jpeg":"image/jpeg", "png":"image/png", "bts":"application/json", "ttf":"font/ttf",
                         "json":"application/json", "woff":"font/woff", "woff2":"font/woff2"]
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, url.host == "app" else {
            task.didFailWithError(URLError(.badURL)); return
        }
        // Accept only packaged pages and numbered images. Container paths may have a /private alias.
        guard url.path.range(of:"^/(index\\.html|app\\.js|media/image-[0-9]+\\.jpg)$",options:.regularExpression) != nil else {
            task.didFailWithError(URLError(.badURL)); return
        }
        let file = root.appendingPathComponent(String(url.path.dropFirst()),isDirectory:false)
        let update = file.lastPathComponent=="app.js" ? LocalSite.liveScript : nil
        guard let content = update ?? (try? Data(contentsOf:file,options:.mappedIfSafe)) else {
            print("Reader missing",file.lastPathComponent)
            task.didFailWithError(URLError(.fileDoesNotExist)); return
        }
        #if DEBUG
        if ["html","js"].contains(file.pathExtension) { print("Reader loaded",file.lastPathComponent,content.count) }
        #endif
        let mime = types[file.pathExtension.lowercased()] ?? "application/octet-stream"
        task.didReceive(URLResponse(url: url, mimeType: mime, expectedContentLength: content.count,
                                    textEncodingName: mime.hasPrefix("text/") ? "utf-8" : nil))
        task.didReceive(content)
        task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}


final class ReaderController: UIViewController {
    private var dark = false
    var immersive = false {
        didSet { setNeedsStatusBarAppearanceUpdate(); setNeedsUpdateOfHomeIndicatorAutoHidden() }
    }
    override var prefersStatusBarHidden: Bool { immersive }
    override var prefersHomeIndicatorAutoHidden: Bool { immersive }
    override var preferredStatusBarStyle: UIStatusBarStyle { dark ? .lightContent : .darkContent }
    func theme(_ value: Int) {
        let r = CGFloat((value>>16)&255)/255, g = CGFloat((value>>8)&255)/255, b = CGFloat(value&255)/255
        view.backgroundColor = UIColor(red:r,green:g,blue:b,alpha:1)
        dark = r*0.2126 + g*0.7152 + b*0.0722 < 0.55
        setNeedsStatusBarAppearanceUpdate()
    }
}

@main
final class Reader: UIResponder, UIApplicationDelegate, WKNavigationDelegate, WKScriptMessageHandlerWithReply, UIGestureRecognizerDelegate {
    var window: UIWindow?
    private var browser: WKWebView!
    private let media = Media()
    private lazy var touchAvailable = CHHapticEngine.capabilitiesForHardware().supportsHaptics
    private lazy var selection = UISelectionFeedbackGenerator()
    private lazy var tap = UIImpactFeedbackGenerator(style:.heavy)
    private lazy var soft = UIImpactFeedbackGenerator(style:.light)
    private lazy var drag = UIImpactFeedbackGenerator(style:.rigid)
    private lazy var confirmation = UINotificationFeedbackGenerator()
    private var lastTouch: TimeInterval = -1
    private func feedback(_ kind:String, level:Double) {
        let now = ProcessInfo.processInfo.systemUptime
        guard UIApplication.shared.applicationState == .active, touchAvailable, now-lastTouch >= (kind == "drag" ? 0.052 : 0.036) else { return }
        switch kind {
        case "tick":
            if level < 0.58 { selection.selectionChanged() }
            else { drag.impactOccurred(intensity:CGFloat(min(level,1))) }
        case "tap":
            if level < 0.58 { soft.impactOccurred(intensity:0.5) }
            else { tap.impactOccurred(intensity:1.0); tap.prepare() }
        case "drag":
            let generator = level >= 0.82 ? tap : (level < 0.58 ? soft : drag)
            generator.impactOccurred(intensity:CGFloat(min(1,max(0.18,level))))
            generator.prepare()
        case "saved":
            if level < 0.58 { soft.impactOccurred() }
            else { confirmation.notificationOccurred(.success) }
        default: return
        }
        lastTouch = now
    }
    private let initial = URL(string:"stream-app://app/index.html")!

    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        let window = UIWindow(frame: UIScreen.main.bounds)
        if touchAvailable { tap.prepare(); drag.prepare() }
        self.window = window
        let vc = ReaderController()
        window.rootViewController = vc
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(LocalSite(), forURLScheme:"stream-app")
        config.userContentController.addScriptMessageHandler(self, contentWorld:.page, name:"stream")
        #if DEBUG
        config.userContentController.addUserScript(WKUserScript(source:"""
        window.addEventListener("error",e=>consoleError(e.message||e.target?.src||"resource",e.lineno));
        window.addEventListener("securitypolicyviolation",e=>consoleError(e.violatedDirective,0));
        function consoleError(message,line){window.webkit.messageHandlers.stream.postMessage({op:"debug",data:{message,line}})}
        """,injectionTime:.atDocumentStart,forMainFrameOnly:true))
        #endif
        browser = WKWebView(frame:.zero, configuration:config)
        browser.navigationDelegate = self
        let pan = UIPanGestureRecognizer(target:self, action:#selector(swipe(_:)))
        pan.maximumNumberOfTouches = 1
        pan.cancelsTouchesInView = false
        pan.delegate = self
        browser.addGestureRecognizer(pan)
        browser.scrollView.contentInsetAdjustmentBehavior = .never
        browser.scrollView.bounces = false
        browser.isOpaque = false
        vc.view.backgroundColor = UIColor(red:0.98, green:0.92, blue:0.84, alpha:1)
        browser.translatesAutoresizingMaskIntoConstraints = false
        vc.view.addSubview(browser)
        let safe = vc.view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
          browser.topAnchor.constraint(equalTo:safe.topAnchor), browser.bottomAnchor.constraint(equalTo:safe.bottomAnchor),
          browser.leadingAnchor.constraint(equalTo:safe.leadingAnchor), browser.trailingAnchor.constraint(equalTo:safe.trailingAnchor)
        ])
        window.makeKeyAndVisible()
        browser.load(URLRequest(url:initial))
        return true
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        #if DEBUG
        webView.evaluateJavaScript("[document.readyState,typeof compose,document.querySelectorAll('svg').length,document.scripts.length,typeof window.StreamHost].join('/')") { result, error in
            print("Reader boot",result ?? "none",error?.localizedDescription ?? "")
        }
        #endif
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error:Error) {
        print("Reader navigation",error.localizedDescription)
    }
    func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
        guard let pan = gestureRecognizer as? UIPanGestureRecognizer else { return true }
        let v = pan.velocity(in:browser)
        return abs(v.x) > abs(v.y) * 1.15
    }
    func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer,
         shouldRecognizeSimultaneouslyWith otherGestureRecognizer: UIGestureRecognizer) -> Bool { true }
    @objc private func swipe(_ pan:UIPanGestureRecognizer) {
        let p = pan.location(in:browser), d = pan.translation(in:browser)
        let state = pan.state == .began ? 0 : pan.state == .changed ? 1 : pan.state == .ended ? 2 : 3
        let x = Int(p.x-d.x), y = Int(p.y-d.y), dx = Int(d.x), dy = Int(d.y)
        browser.evaluateJavaScript("window.streamPan?.(\(state),\(x),\(y),\(dx),\(dy))")
        #if DEBUG
        if state == 2 { print("Reader pan",dx,dy) }
        #endif
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        (window?.rootViewController as? ReaderController)?.immersive = false
        webView.load(URLRequest(url:initial))
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if action.request.url == initial && action.targetFrame?.isMainFrame != false { decisionHandler(.allow); return }
        decisionHandler(.cancel)
        if let url = action.request.url, url.scheme == "https", action.sourceFrame.isMainFrame {
            UIApplication.shared.open(url)
        }
    }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler reply: @escaping (Any?,String?) -> Void) {
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url == initial,
              let body = message.body as? [String:Any], let op = body["op"] as? String,
              let data = body["data"] as? [String:Any] else { reply(nil,"invalid"); return }
        do {
            switch op {
            #if DEBUG
            case "preview":
                guard let ip = data["ip"] as? String else { throw URLError(.badURL) }
                if ip.isEmpty { LocalSite.liveScript=nil; reply("reload",nil);return }
                try media.preview(ip,data["id"] as? String ?? "") { script, id in
                    if let script { LocalSite.liveScript=script }
                    reply(id,nil)
                }
                return
            case "debug": print("Reader script",data["message"] ?? "",data["line"] ?? "")
            #endif
            case "immersive": (window?.rootViewController as? ReaderController)?.immersive = data["value"] as? Bool ?? false
            case "hasHaptics": reply(touchAvailable ? "3":"0",nil); return
            case "haptic": feedback(data["kind"] as? String ?? "",level:data["level"] as? Double ?? 0.4)
            case "theme":
                guard let color = data["color"] as? Int, (0...0xffffff).contains(color) else { throw URLError(.badURL) }
                (window?.rootViewController as? ReaderController)?.theme(color)
            case "share":
                guard let text = data["text"] as? String, let vc = window?.rootViewController else { throw URLError(.badURL) }
                let sheet = UIActivityViewController(activityItems:[text], applicationActivities:nil)
                sheet.popoverPresentationController?.sourceView = browser
                sheet.popoverPresentationController?.sourceRect = CGRect(x:browser.bounds.midX,y:browser.bounds.midY,width:1,height:1)
                vc.present(sheet,animated:true)
            case "list": reply(try media.list(),nil); return
            case "lookup","download": try media.fetch(op,data,reply); return
            case "cancel","remove": try media.change(op,data)
            case "state": reply(StreamPlayer.shared.snapshot(),nil); return
            case "load","queue":
                #if DEBUG
                if op == "load",let items = data["items"] as? [[String:Any]],let index = data["index"] as? Int, items.indices.contains(index) {
                    let url = items[index]["url"] as? String ?? ""
                    print("Reader playback",url == "offline" ? "offline" : url.hasPrefix("media/") ? "bundled" : "online")
                }
                #endif
                try StreamPlayer.shared.command(op,media.playlist(data))
            case "pause","play","stop","seek": try StreamPlayer.shared.command(op,(data["value"] as? NSNumber)?.stringValue ?? "")
            default: throw URLError(.unsupportedURL)
            }
            reply("",nil)
        } catch { reply(nil,"无法完成操作") }
    }
}

# 溪水旁 · 旧版 WebView 对照工程

当前主线在 [Expo 工程](../xishuipang-flat/)，启动新版请看[三端手册](../docs/EXPO.md)。本页仅适用于之前的设备安装包。

期刊服务见[只读验收说明](../docs/OPERATIONS.md)。已配置 HTTPS 地址时自动连接。使用本机 Atlas 配置时双击 [Check-GraphQL.command](Check-GraphQL.command)，预览仅监听本机。

本目录是独立的三端构建入口。界面和内容共用 ../design/stream-05/source 与其目录数据。iOS 通过 WKWebView，Android 通过 WebView 展示同一套界面。系统播放、锁屏媒体控制、分享和离线音频由 Swift 与 Java 处理。新版 Expo 项目位于 ../xishuipang-flat，共享其中的原生播放器和经文工具。两个工程的本机数据库彼此独立。

## Mac 上使用

- iPhone 打开 ios/StreamReader.xcodeproj，选择已连接设备后运行。原开发机的工程保留本机 Personal Team 配置，技术交接包已移除此字段，请自行选择团队，无需运行 project.rb。首次签名和证书续期由 Xcode 管理。修改 JS 后先用下方命令重新生成 Site，或使用开发预览。
- OPPO 可在「OPPO 互联 → 文件管理 → 导入至平板」中选择 StreamReader-debug.apk，然后在平板「文件管理 → 安装包」中更新并打开《溪水旁》。也可通过 USB 调试双击 Install-OPPO.command，核对平板授权和终端里的型号后覆盖安装。保留已有应用及其本机数据。
- 网页静态目录为 Site。请使用 HTTP 静态服务并在需要安全上下文的功能上使用 HTTPS。不要把 build、私钥或整个仓库作为网站根目录。

## 开发预览

Mac 网页联调使用同一套构建。启动 Live-Preview.command 后，在 Chrome 打开本机的 Site/index.html。开发版标签标题末尾显示界面版本，能与设备「开发预览」里的版本对照。前台每 1.7 秒检查本地 revision.js，更新后恢复页面和滚动位置。编辑输入、打开弹窗、拖动、下载、网页播放或朗读期间会延后更新。这个入口仅供本机调试，正式网站仍使用 HTTPS。

1. 在 Mac 上双击 Live-Preview.command，保留终端窗口。设备与 Mac 连接同一可信 Wi-Fi，按系统提示允许局域网访问。
2. 原开发机已创建仅存在于 build 目录的 auto-preview 标记。带此标记构建的开发版会自动连接构建时的 Mac 私网地址。新环境可在打包前使用 mkdir -p build && touch build/auto-preview，或设置 STREAM_AUTO_PREVIEW=1。STREAM_AUTO_PREVIEW=0 可禁用构建时的默认地址。正式站点构建排除该地址和预览公钥。
3. 在「关于与数据 → 开发预览」查看连接状态和当前运行的界面版本号。若 Mac 换了 IP，填写终端显示的新 IPv4 地址，点「连接并自动刷新」。设备会记住手动地址。端口固定为 4317。默认使用 en0，可用 STREAM_LAN 指定其他本地网卡的私网 IPv4。iPhone 若提示 Local network prohibited，在「设置 → 隐私与安全性 → 本地网络」检查《溪水旁》的权限。
4. 修改 mobile/web、design/stream-05/source 或 xishuipang-flat/lib/scripture 目录下的 JS 会自动重建。前台设备每 1.7 秒检查一次，断线后逐步延长重试间隔。验签通过后重载界面，尝试恢复原页面、滚动位置和播放状态。编辑笔记、弹窗打开、下载进行中或正在使用线上期刊服务时延后刷新。预览服务只提供界面 JS，界面源码会以明文在局域网传输。
5. 在开发预览中选择「恢复内置界面」会退出预览并记住关闭选择。停止 Mac 服务不会清除已经载入内存的预览代码。Swift、Java、权限、图片、HTML、目录数据和音频资源仍需重新构建安装。

保留本机 build/reload.pem 和 build/local-debug.keystore，禁止提交或分享。换开发机或更换预览密钥后需重新安装带对应公钥的构建。调试签名仅供本地验收。正式发布前须配置正式签名、应用图标、服务地址、内容使用许可与隐私说明，并关闭开发预览。

## 构建与检查

在 mobile 目录执行以下命令。使用本机 Node、JDK 11、Android SDK 33 和 Build Tools 33.0.2。重建资源缓存还需要 ffmpeg 和 Swift。

```sh
node build.cjs
node tests/session.cjs
node dev.cjs --check
bash android/build.sh
(cd ../design/stream-05 && node source/build.cjs --fast && node source/test.cjs && node source/measure.cjs && node source/stress.cjs)
node tests/cache.cjs
(cd ../design/stream-05 && node source/atlas-test.cjs)
```

打包默认使用第 78 至 85 期本地资料，未设置生产账号或线上期刊后端。可用 STREAM_GRAPHQL_URL 指向自有的 HTTPS 只读期刊 API，远程音频还需在两端审核并配置域名。执行 STREAM_RELEASE=1 node build.cjs 生成独立的 build/release/Site、build/release/public 和 StreamReader-web.zip。不会覆盖 Site 或开发密钥。原生触感、App 图标和下载白名单需要重新安装，用旧包联调仅更新 JS。触感开关在「我的 → 个人设置」，无硬件或旧原生包自动隐藏。

## 旧开发版验收记录 · 2026-12-23

- iPhone 13 mini 已通过 Personal Team 签名安装，用户确认有声播放、锁屏续播和暂停继续正常。第二次更新后已确认夜读底色覆盖系统栏，原生手势收到四次向左滑动。侧滑返回与播放器上下滑仍待人工确认。
- iPhone 17 Pro 模拟器实测诗篇第 23 篇、对照阅读、跟读高亮和国语录音下载。文件为 472737 字节，ffprobe 检测长度 59.09 秒。重启后原生日志确认为离线源。真人音轨按经节长度估算进度，英文文字 ASV 和真人朗读 WEB 在措辞上有差异。
- OPPO Pad Mini 通过 OPPO 互联更新至 1.0.1（versionCode 3）。APK 通过 v2 和 v3 签名验证，内置脚本和 HTML 当时与 Site 逐字节一致。之后的首页和轮播改动通过开发预览同步，未重装 APK。尚未实测平板系统媒体通知及锁屏播放。
- 三组视口的界面与桥接模拟检查通过，覆盖横滑、切换主题、队列、远程进度、重新载入、离线选择和每组 100 次切换。407 项布局检查通过，1022 个场景未报告可能的文字冲突。Node 压测共 1200 次布局和 100 万次经节定位，详细数据见 ../design/stream-05/stress-results.json。以上均不代表设备帧率。
- 同一局域网双端联调通过。iPhone 13 mini 的 Xcode 运行日志确认 d38dbb4b7a → 277ea0453e → d38dbb4b7a，平板用户确认看到了 277ea0453e 中的临时标记「平板 联调 01」。标记已从源码移除。签名及篡改拒绝检查通过。两端桥接模拟覆盖自动连接、页面和播放状态恢复、编辑和下载期间延后刷新、关闭后不自动重连。

## 1.1.0 内测 4

最新构建请按 [测试手册](../docs/TESTING.md) 重装，包括原生触感、商店图标和圣经时空。触感、硬件锁屏及地图性能需在新版重测。请勿将上面的早期设备结果作为本版验收记录。开发密钥和测试签名不在交接包内。

## 真机交互验收

首次升级触感版，请在原设备上覆盖安装 Debug，保留笔记和播放记录。热刷新不能加入 Swift、Java 或 Android 马达权限。在「我的 → 个人设置」检查「触感力度」，默认加强，点一下切换轻柔。另有独立的「触感反馈」开关和「交互自检」。系统的马达、辅助功能和触感设置优先。Android 使用触感用途的短脉冲。OPPO Pad Mini 自检无马达时保留按压、局部明暗变化和浮动进度时间。

用期刊列表中段测试横拖，不要从首页轮播图、进度条、地图或输入框起手。开启减少动态效果时仍会跟随手指，松手后直接就位。双击字标进入全屏，右下角退出。切换页面或打开详情会在需要时恢复导航。播放、全屏、编辑和拖动期间开发版暂缓整页热刷新，请退出全屏并暂停播放后核对版本。静态体验包没有联调代码。

在独立测试浏览器配置中打开本地页面，运行 tests/interaction-dom.js 可检查拖动中两页是否接合、全屏退出、按钮回弹和定位。tests/playback-dom.js 检查播放与倍速更新期间的界面节点与图片是否保留。测试会改变该测试配置的播放状态，请使用空白测试配置。

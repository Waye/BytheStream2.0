# 溪水旁 · iOS 模拟器试播

这个独立的 Xcode 工程仅支持模拟器，应用名为「溪水旁试播」，使用自己的 bundle ID。它把 xishuipang-flat 的 Expo Web 导出装入 WKWebView，通过仅限本地页面的桥调用项目原有的 StreamPlayer.swift。首页和聆听、圣经页面沿用应用代码。屏幕最下方的深蓝色试播条只在这里出现。

## 覆盖范围

- 期刊使用 design/stream-05 的本地资料，目录和搜索由内置数据响应，不能验证正式后端或账户。两段期刊录音从项目 tts/output 打包。
- 主日信息和英文圣经可直接流式播放，国语圣经先查询录音地址。书卷从 Metro 资源按需读取。
- 试播环境没有完整 Expo Modules、React Native 渲染和 iOS 原生下载路径。此工程无法证明正式包锁屏控制、离线下载或真机行为。

## 复测

从仓库根目录执行 `node ios-simulator/prepare.cjs`。本机需要项目已有的 node_modules 和期刊、图片、音频资源。脚本在 xishuipang-flat/.expo/ios-stage 下生成临时副本，生成的 Site 只供模拟器使用。项目源文件更新后重新执行此命令。打开 StreamCheck.xcodeproj，选择 StreamCheck 和 iPhone 模拟器后运行。已安装的试播版也可以直接从模拟器桌面启动。

在 Xcode 使用 Product → Test 启动 BackgroundPlaybackTests。用例会播放本机录音，退到主屏幕保持 12 秒，回到前台确认时间至少推进 10 秒，再暂停。测试不操作锁屏按钮。

使用 `node ios-simulator/report.cjs <模拟器UDID>` 汇总最近一次启动的播放状态。日志存于试播应用 Documents/playback.jsonl，每次打开进程时重置。app-controller 表示页面控制器发出的播放请求。native-probe 表示页面不可用时的独立 Swift 试播。systemRate、标题、封面和命令启用状态来自应用端的 MediaPlayer 接口，无法证明系统已经展示控件，也无法证明音频输出质量。

真机验收需使用包含 StreamPlayback 的正式 Expo 开发构建。播放主日录音后锁屏，检查封面和标题，逐个点击暂停、继续、拖动进度、前后切换，解锁后对照应用时间、曲目和队列。

# 测试组 · 第一次打开溪水旁

**主持人先完整解压 StreamReader-Demo.zip。** 在电脑双击 START.html，先点「播放 18 秒短片」。放完点「关闭」，再点右上角「打开应用」。不需要下载开发工具。可以先断网试读，再联网测试讲道和听经。

OPPO Pad Mini 自检显示「无马达」时，播放、切歌和定位请观察按钮、进度点和浮动时间，实机震动一栏填「不适用」。在支持触感的 iPhone 上比较加强与轻柔。

## 选一个入口

| 设备 | 操作 |
| --- | --- |
| 电脑 | START.html 是讲解页。web/index.html 是应用。两者都要保留旁边的文件夹。若浏览器限制本地音频或存储，按下方步骤运行本机网站。 |
| Android 手机、OPPO 平板 | 从负责人处取得同一包内的 StreamReader-test.apk。核对版本和校验值，复制到平板，在文件管理中点开安装。仅在确认来源后临时允许该文件管理器安装，完成后关闭该权限。最低 Android 8。无需 USB 调试。 |
| iPhone、iPad | 若只看效果，可让主持人投影，或打开技术组提供的受限 HTTPS 预览地址。原生锁屏和触感请走下方 Xcode 安装。当前没有公开下载页或 TestFlight 邀请。 |
| 已有开发版的设备 | 测试版与开发版标识相同，覆盖更新会关闭热刷新。开发组使用 StreamReader-debug.apk 或 iOS Debug。遇到签名冲突请停止安装，先导出笔记，联系负责人核对签名。 |

在解压的体验包内打开终端。Mac 可用以下命令，Windows 将 python3 换成 py。打开 http://127.0.0.1:8080/ ，按 Ctrl+C 停止。

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory web
```

本地文件、不同域名和不同端口的存储彼此独立。网页音频下载取决于来源允许跨域读取及浏览器存储空间。下载和锁屏验收以原生设备为准。

## 技术同工 · iOS

准备 Mac、Xcode、iOS 16 或更新的模拟器运行时。解压技术包。包内预置 Release 的 Site，不需要安装 Expo 或 npm 依赖。若从源码新建，在项目根运行 `cd mobile && STREAM_RELEASE=1 node build.cjs`。

1. 打开 `mobile/ios/StreamReader.xcodeproj`，选择 StreamReader。进入 Product → Scheme → Edit Scheme → Run，选择 **Release**。目标选择 iPhone 模拟器，点运行。再换 iPad 模拟器检查横屏。若显示无运行时，在 Xcode 设置中安装与当前 SDK 兼容的 iOS Simulator。
2. 原生真机用数据线连接，解锁并信任 Mac。按系统提示启用开发者模式。选择自己的开发团队和自动签名，选择设备，点运行。若标识不可用，用团队批准的独立测试标识，保留正式标识。个人开发签名仅用于本地测试。
3. 要热刷新时先在 mobile 执行 `node build.cjs`，将 Run 切回 Debug 并重新安装。有签名权限的开发同工负责现场安装。不要互传个人证书和私钥。

也可以先在 Simulator 界面启动一台模拟器，在项目根运行以下命令。一次只启动一台。

```sh
cd mobile
xcodebuild -project ios/StreamReader.xcodeproj -scheme StreamReader -configuration Release \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath "$PWD/build/Sim" \
  CODE_SIGNING_ALLOWED=NO build
xcrun simctl install booted build/Sim/Build/Products/Release-iphonesimulator/StreamReader.app
xcrun simctl launch booted com.xishuipang.reader
```

## 技术同工 · Android

Mac 使用 Node 20+、Swift、FFmpeg、JDK 11、Android SDK Platform 33、Build Tools 33.0.2。打 AAB 时另备 Platform 36 与 bundletool 完整 JAR，设置 `BUNDLETOOL_JAR` 为其绝对路径。本机缺 36 时仅用 33 桩编译验证，仍要在 Android 16 复测。SDK 路径默认 `$HOME/Library/Android/sdk`，可以设置 `ANDROID_HOME`。运行以下命令不提交商店。

```sh
cd mobile
bash android/build.sh --test
bash android/release.sh
node store/preflight.cjs
```

APK 在 `build/release/StreamReader-test.apk`，只供测试，不能用 AAB 直接安装。需要联调时执行 `bash android/build.sh`，用 `Install-OPPO.command` 或 OPPO 互联传输 `StreamReader-debug.apk`。新开发机产生不同的测试签名，不能直接覆盖旧签名。

## 验收表

请为每台设备各保留一份。状态使用「通过 / 问题 / 不支持 / 未测」。先试一遍无网路径。

| 任务 | 期望结果 | 状态 |
| --- | --- | --- |
| 在「我的」进入交互自检 | 有马达时可直接试按。显示「需更新」时重新安装新版原生包。系统关闭触感、模拟器和无马达设备以视觉反馈为准 | |
| 在列表横拖到四成、五成半和六成 | 四成回弹，五成半停住或往回拖会吸回，继续向前甩会翻页。六成松手翻页。相邻页面在拖动中可见，纵滚与首页宣传栏仍各自工作 | |
| 在期刊页快速双击「溪水旁」 | 栏目不变，导航、播放条收起，声音继续。点右下角退出，网页可按 Esc。恢复原栏目与位置 | |
| 播放、切歌、拖动进度与调速 | 按下图标缩小，松开回弹。减少动态效果时检查局部明暗反馈。拖到 73% 时圆点、进度和时间对齐。调到 1.5× 后暂停继续仍为 1.5×，换一条、锁屏切歌或自动下一首回到 1× | |
| 冷启动、点字标、切换栏目 | 直接进入首页，回首页路径清晰，栏目易区分 | |
| 左右滑宣传栏，进入聚会 | 画面完整，链接和时间与堂会官网一致 | |
| 第 85 期选一文，放大字号、夜读、旋转两次 | 上下铺满，正文可见，横竖屏无重复栏目 | |
| 播放内置录音，拖进度、折叠、换页、再展开 | 进度连续，收起时不暂停 | |
| 加入喜欢，新建歌单，再次开应用 | 列表无重复，名字及成员保留 | |
| 锁屏 30 秒，暂停、继续，蓝牙断开和来电后恢复 | 媒体信息、进度和声音一致，无两路同时播放 | |
| 支持触感的真机点播放、加喜欢，保存一条感悟，拖进度 | 触感短促，在「触感力度」里比较加强与轻柔，拖动越快触感越密，松手只提交一次定位。「我的 → 个人设置 → 触感反馈」关闭后静默，重启后仍关闭。无马达时检查界面反馈 | |
| 下载主日信息、国语和英语各一章，打开飞行模式并重启 | 「聆听 → 下载」三段都能播放，删除后列表同步更新 | |
| 中英对照，切换朗读，在跟读时手动滑动 | 能返回播放位置。人工记录明显的估时误差及译本差异 | |
| 同节写两条感悟、划线、导出、删除其中一条 | 记录有设备名，另一条保留，分享可取消 | |
| 时间线看保罗前往罗马，地图旋转缩放再打开经文 | 经文定位正确，地图无需定位权限，缩放不带动整页 | |
| 关闭定位、网络失败、账号暂不可用 | 可继续访客试读，笔记无丢失 | |

**反馈模板**　版本与机型 / 系统 / 网络 / 横竖屏 / 入口 / 操作 / 预期 / 实际 / 能否重现 / 隐去个人信息的截图。阻断阅读、数据丢失、崩溃与后台播放异常优先处理。负责人汇总复测通过后再进入部署评审。

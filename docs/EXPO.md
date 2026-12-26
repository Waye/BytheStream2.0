# 溪水旁 Preview · 开发与内测

同一套 React Native 页面供 iPhone、iPad、Android 和 Web 使用。进入首页就能试读，不用登录。旧 WebView 页面代码已归档到迁移分支的 `a7b347f`，原生地图仍用独立 WebView。两个 App 可以并存，请先保留旧版及其本机资料。

## 在这台 Mac 上继续

如果网页和模拟器已经打开，保留终端即可。需要重新开时，在 Mac 终端运行以下命令。

```bash
cd ~/Desktop/BytheStream2.0/xishuipang-flat
bash Preview.command
```

- 浏览器访问 [本机网页](http://localhost:8081/)。脚本会安装已编译的模拟器客户端。若尚未编译，请先执行下方的首次安装步骤。
- 已配置 `server/.env` 时，脚本在本机端口 4000 启动只读 GraphQL，或复用已有服务。未配置时可以在「我的 → 个人设置 → 期刊数据」选「仅随包期刊」。本机预览不会启动登录、上传或正式 Redis。
- 修改 `src/` 下的 TSX 可触发 Fast Refresh。改原刊、插画、海岸线或 `scripts/globe.ts` 后运行 `npm run reader:prepare`。若切换数据结构后看到旧界面，重新载入客户端。改服务端后重启对应服务。改原生模块、权限或依赖后重新预构建和编译。
- 按 Ctrl+C 停止这次新开的服务。排错看 `.expo/build/` 中的 `metro.log`、`graphql.log`、`simulator.log`、`ios.log`、`android.log`。日志留在本机。

### OPPO Pad mini

先完成 Android 编译并开启上述预览。将已启用 USB 调试的平板用数据线连到 Mac，确认自己认可的电脑。另开一个终端运行以下命令。

```bash
bash ~/Desktop/BytheStream2.0/xishuipang-flat/OPPO.command
```

脚本仅在检测到一台已授权的 OPPO USB 设备时继续。它安装 arm64 调试包，用 ADB 将 8081、4000 转回 Mac，再打开 Preview。重新连接 USB 后如有需要可重新执行。平板自检曾报告无马达，检查按钮动画和跟手滑动即可。

若首次安装后还需要同工查看预览画面，可在上面的命令末尾加 ` --check`。安装完成后，脚本核对包名 `com.xishuipang.reader.preview` 并打开新版。等手机或平板上出现要检查的页面，收起通知和浮窗，再在终端按回车保存一次截图，输入 `n` 跳过。旧版应用可以保留。安装日志在 `.expo/build/oppo.log`。

脚本通过 ADB 的 USB 选择器识别设备，并等待授权最多 40 秒。它会区分未连接、未授权、离线、多设备和安装失败。USB 重新接入后请保持屏幕解锁，必要时选择「文件传输」。

需要请同工检查画面时，先全屏打开溪水旁 Preview，关闭通知和浮窗，避开私人笔记与验证码，再在 Mac 终端执行以下命令。

```bash
bash ~/Desktop/BytheStream2.0/xishuipang-flat/Check-OPPO.command
```

此脚本仅检查 USB、安装状态、端口转发和 Metro 服务。确认 Preview 位于前台后，保存一张设备全屏截图到 `.expo/build/oppo-preview.png`。本机日志为 `.expo/build/oppo-check.log`。不录屏、不上传，下次运行会替换上一次截图。端口正常不代表应用已完成加载，请同时核对实际画面。

### 账号入口

「我的 → 登录」和「个人设置 → 用户登录」进入同一页面。预览默认只读，Google、Facebook 和邮箱显示锁形图标，可查看未开放提示，再选择继续以访客身份阅读。登录服务开启后按[账号与密钥待办](OPERATIONS.md)验证授权、验证码与退出。本机笔记、歌单及收藏始终随设备保存，退出账号不会清除这些记录。

### iPhone 与 iPad 真机

预览标识为 `com.xishuipang.reader.preview`。模拟器包不能装入真机。在 Xcode 中打开 `ios/Preview.xcworkspace`，选择 Preview 和目标设备。由有权限的开发者确认 Team 和签名，保持旧 App 标识不变。真机无法通过自己的 127.0.0.1 连接 Mac。连接可信局域网，用测试用 HTTPS GraphQL 服务地址启动独立 Metro，或直接测试随包内容。

```bash
cd ~/Desktop/BytheStream2.0/xishuipang-flat
# 先结束占用 8081 的本机预览，按需配置 EXPO_PUBLIC_GRAPHQL_URL
npm run start -- --lan
```

使用新装的开发客户端扫描 Metro 二维码。Expo Go 不包含本项目的原生播放模块。系统锁屏、电话打断、蓝牙和后台切歌需真机验收。

## 首次安装

从整个仓库开始，保留相邻的 `design/stream-05`。开发基线为 Node 20.19.4、Expo SDK 52、React Native 0.76.9、React 18、TypeScript strict。Mac 使用 Xcode、CocoaPods、JDK 17、Android SDK 和 platform-tools。首次安装需要访问 npm、CocoaPods、Google Maven 及 Gradle。自动构建脚本针对 Apple Silicon 模拟器与 ARM64 平板。

```bash
cd xishuipang-flat
export PATH="$HOME/.nvm/versions/node/v20.19.4/bin:$PATH"
npm ci
(cd server && npm ci && npm run build)
npm run reader:prepare
./node_modules/.bin/expo prebuild --no-install
(cd ios && pod install)
bash scripts/build-preview.sh ios android
bash Preview.command
```

可单独执行 `bash scripts/build-preview.sh ios` 或 `bash scripts/build-preview.sh android`。首次仅试网页可只执行 `npm ci`、`npm run web`。生成的 `ios/`、`android/` 和 `src/generated/` 按需重建。长期维护的原生播放代码位于 `modules/stream-playback/`。

## 内容与本机资料

| 内容 | 读取与保存方式 |
| --- | --- |
| 原刊、正文与图片 | Apollo 查询 Fastify + Mercurius。目录优先显示缓存或 8 期随包内容，联网更新，正文按篇读取。Expo Image 使用内存和磁盘缓存。 |
| 目录之外的搜索 | 在线请求服务器，输入防抖。断网时搜索随包原稿。 |
| 中英读经 | 按书卷读取本地简繁和合本和 ASV。文理和合、WEB 文本需要网络。英文音频使用 WEB，和 ASV 有用词差异。逐节滚动采用时长估算。 |
| 笔记、划线、喜欢、歌单、进度 | Zustand 管理内存状态。原生端使用 SQLite WAL、版本检查与事务。网页使用同源 localStorage，离线音频放入 IndexedDB。不会把私人笔记发送给期刊后端。 |
| 播放与离线 | Swift 和 Android 播放服务接管后台队列和系统控制。Web 采用浏览器媒体能力。主日信息和中英文听经支持按条下载。外站跨域策略可能影响浏览器下载。 |
| 地图与天气 | 只在地图页面载入 Three.js，原生 WebView 和网页沙盒 iframe 隔离，使用本地矢量海岸线、地名和路线。天气使用原生 Skia 或网页 Canvas，定位和网络估位由读者主动选择。 |

### 缓存与播放进度

- 启动时先恢复上次保留的公开期刊数据，随后更新目录。连续的公开查询在最后一次响应后等待 1.2 秒再保存，内容相同就跳过写入。磁盘快照预算为 44 万个字符，目录优先。没有完整缓存的正文仍需联网。搜索记录、账号和临时播放地址不写入该快照。
- 同一期音频列表成功读取后，10 分钟内重新进入优先使用缓存。首页下拉或期刊页点刷新可立即查询。中英书卷最多缓存 3 卷，繁体书卷另存 2 卷。相同书卷同时打开时共用读取任务。
- 播放时每 4 秒检查一次进度，暂停、切换曲目和应用状态变化时也会保存。进度、当次音频时长、倍速、队列和读经位置单独保存。笔记、收藏和歌单变更时保存完整资料，导出仍包含最新进度。网页多窗口同时修改时，检测到冲突会提示重新载入，先复制备份再处理。
- 天气仅在当前会话内按来源缓存 30 分钟，缓存中不保留坐标。宣传栏滚出视口、离开首页或应用进入后台时，暂停轮播与天气绘制。

### 安全迁移

1. 在已更新的旧版「关于溪水旁」点「导出到新版溪水旁」。若没有该选项，请技术同工从含迁移历史的仓库运行 `git worktree add --detach ../StreamReader-history a7b347f`，在独立目录按当时的说明更新旧版，勿卸载旧 App。整个备份含私人笔记，只在自己的设备上传递。
2. 新版先暂停音频，在「我的 → 迁移资料」复制当前资料自留一份。粘贴旧备份后核对数量，再点「备份当前资料并合并」。
3. 核对同一节经文的多条笔记、设备名、标记、收藏、喜欢和自建歌单，退出并重开后再看一次。合并保留本机设备名、天气偏好和已有播放进度。需要时可两次确认还原上次导入前资料。只保留最近一次事务备份。
4. 同一存储区的旧版数据首次启动会尝试自动读取。不同应用标识或不同网页来源不能互读，需手动导入。离线文件、账号凭据不会迁移，音频需重新下载。确认成功后清理剪贴板。

## 只读数据与部署

- 本机只读验收只从 `server/.env` 取 `MONGO_URI`、`MONGO_DB`，以具备读取权限的账号连接 MongoDB Atlas。仅把服务的公开地址写入客户端。不要提交 .env、数据库凭据或 R2 密钥。
- 此前真实只读验收得到 87 条目录记录、86 期有效期刊，第 86 期 10 篇，搜索「祷告」命中 125 篇。最新一期有声条目为 0。两段随包试听和教会主日音频属于其他来源。目录冷启动的一次测量为 26.8 秒，不能当作稳定性能指标。
- 生产型测试服务在 `server` 目录用 `npm run build && npm start`，按需设置 `REDIS_URL`，未配置时使用内存缓存。限制 `CORS_ORIGINS` 为实际网页来源，默认保持访客模式。Google、Facebook、邮箱凭据按[部署手册](OPERATIONS.md)更新，认证流程需复测。
- 期刊配音沿用[RTX 5070 上的 IndexTTS 与 Cloudflare R2 流程](TTS.md)。合成、校对、确认上传和音频索引更新后，再为服务配置 `AUDIO_STATE_PATH` 与 `AUDIO_BASE_URL`。在有录音的期数核对 GraphQL、首播和拖动进度。预览不会代替同工审听或自动上传。
- 网页构建前将 `EXPO_PUBLIC_GRAPHQL_URL` 设置为有权限使用的 HTTPS 地址，路径以 `/graphql` 结尾。执行 `npm run export:web`，把 `dist/` 放在支持将页面路由回退到 index.html 的静态服务。未设置地址的发布构建只使用随包期刊。
- 上架前核对届时的 SDK 和签名要求，决定正式包名与旧版资料升级策略，完成隐私与授权复核以及两台真机回归。当前是独立开发版，不会自动提交商店。

## 回归检查

安装前后端开发依赖后，在 `xishuipang-flat` 运行 `bash scripts/check-reader.sh`。该脚本生成资源、检查类型、模拟服务端与 OPPO 连接、测试读者资料及音频、导出配音稿，再导出 iOS、Android、Web 到 `.expo/reader-export/`。需要 sqlite3。可用 `npm run reader:test` 单独复测读者功能。脚本不会安装应用、启动真实数据库或写入 R2。

服务端测试使用固定原稿和模拟缓存故障，播放器测试替换系统适配器，均不能代替真机或真实 Redis。全平台导出验证打包，原生编译结果另看 Xcode 与 Gradle 日志。

同工演示时从第 86 期进入一篇文章，打开经文引用，点一节写两次感悟。在聆听页试两段录音，第一段调快后切到第二段，确认回到 1×。选一条主日信息和一章英文圣经下载，断网重启后播放，再测试锁屏暂停、继续和切歌。最后横竖屏切换，检查插图、文字、跟手翻页和地图。天气预览可直接选「雪」，不必授权定位。


### 交互与性能复测

| 操作 | 预期结果 |
| --- | --- |
| 在期刊页缓慢向左拖动约三分之一屏，再松开 | 聆听页随手指露出，松开后回到期刊。拖过半屏或同方向快速甩动时翻一页，边缘有阻力。 |
| 双击「溪水旁」，再点右下角退出 | 导航和迷你播放器一起收起，退出后回到原页面。单击标题仍回到首页。 |
| 将试听调至 1.25 倍速，暂停后拖动进度，重启应用 | 当前时间、总时长、滑块比例和倍速一致。尚未加载媒体时进度只读。换另一首后回到 1 倍速。 |
| 在「个人设置 → 动作与反馈」切换减少动态效果和触感 | 检查按钮、进度条、收起播放器、横滑和天气。触感须在配备马达的手机上复测。 |
| 「圣经 → 地球」切换全球、看行程、找地点与时间线 | 单指转动地球，双指平移和缩放。点地名查看相关事件，再切换横竖屏，地图应适应可用区域。 |
| 运行 `npm run reader:test` | 检查 1,000 条模拟笔记下的完整资料与进度记录字节数、SQLite 连续写入、缓存过滤与合并。字节数不代表帧率或实际磁盘占用。 |

评估真机流畅度时使用同一台设备、同一套数据和同一构建类型，分别记录冷启动与热启动。用 Instruments 或 Android Studio Profiler 检查连续翻页、长篇跟读、拖动进度和地图缩放时的掉帧及内存。不要把网页预览或开发模式的帧率当成发布版结果。

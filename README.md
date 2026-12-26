<img src="mobile/store/play-icon.png" width="92" alt="溪水旁应用图标">

# 溪水旁 · By the Stream

**多伦多华人福音堂的随身教会杂志**　｜　Expo 迁移预览　｜　iPhone、iPad、Android、网页

从一篇弟兄姊妹的见证开始。读到引用的经文，点开中英对照，听一段朗读，写下今天的回应。下次出门前，也可以把主日信息下载到手机，路上接着听。

**运行新版**　[三端安装、热更新、数据迁移与验收](docs/EXPO.md) · [Expo 工程](xishuipang-flat/) · [只读数据服务](xishuipang-flat/server/)

在已完成首次安装的 Mac 上，从仓库根目录执行 `bash xishuipang-flat/Preview.command`。浏览器打开 [localhost:8081](http://localhost:8081/)，已编译的 iOS 模拟器客户端会一起启动。OPPO 平板的安装与 USB 联调见手册。普通读者进入首页即可试读。

> 以下短片、插画效果图和 Demo 压缩包展示上一版视觉设计。新版使用同一套插画和配色，页面、导航、播放控件和存储已经迁至 Expo。请用上面的入口验收新版。

[![18 秒看溪水旁，手机横滑与播放、平板时间线和地图、电脑主日信息](docs/media/ByTheStream.gif)](docs/media/ByTheStream.mp4)

**[播放 18 秒有声短片](docs/media/ByTheStream.mp4)**　点图或链接可打开 MP4。钢琴奏起巴赫《C 大调前奏曲》，随后是《诗篇》朗读。上方循环预览静音，触感用按钮回弹和机身轻动示意。

**拿起手机试试。** 在期刊列表中间向左拖，可以看见聆听页。松手前没过半屏会吸回去，拖过六成就能稳稳翻页。双击「溪水旁」收起上下栏，点右下角退出。单击字标回首页。

![从聚会消息，到本期文章、继续读经和往期选读](design/stream-05/手机-首页.png)

**第一次体验**　拿到 `StreamReader-Demo.zip` 后先完整解压，双击 `START.html`。按左右方向键看介绍，点「打开应用」实际操作。访客可以直接使用，无需账号或数据库。

**旧版演示准备**　参见[静态体验包手册](docs/TESTING.md)。在源码目录先运行 `cd mobile && STREAM_RELEASE=1 node build.cjs`，再打开 [图文演示](docs/demo.html)。技术包已带静态页面。

| 想做什么 | 从这里开始 |
| --- | --- |
| 给同工展示 | [六分钟演示与讲稿](docs/demo.html) · [独立的产品文案与图册](docs/PRODUCT.md) |
| 安装、模拟、试读、记录问题 | [测试手册](docs/TESTING.md) · [使用帮助](mobile/build/release/public/support.html) |
| 开发、连接真机、同步刷新 | [Expo 三端开发](docs/EXPO.md) · [旧版构建](mobile/README.md) |
| 校对时间线与地图 | [经文依据、地点和制图说明](design/stream-05/ATLAS.md) |
| 在 RTX 5070 上制作有声期刊 | [IndexTTS 合成、审听与 Cloudflare R2](docs/TTS.md) |
| 搭建测试服务器、恢复登录、准备送审 | [部署顺序、账号和回退](docs/OPERATIONS.md) |

## 一次读完，也可以分几次听

**读刊。** 首页上方轮播堂会消息，点进聚会看时间和官网。下方进入本期，收藏喜欢的文章，点文中照片看原图。夜读、字号、简繁可以按读者习惯调整。

![期刊目录、图文阅读和夜读](design/stream-05/期刊与阅读.png)

**聆听。** 把一期有声文章、主日信息和圣经章节编在同一张歌单里。播放条右侧向下箭头可以收起它。声音继续，书页留给文字。有触感硬件的设备会在播放、收藏、保存感悟等操作后给出短促反馈，在「我的 → 个人设置」里可以选择加强、轻柔或关闭。拖进度会有一连串短触感，点倍速可感受节奏快慢。换一条录音从 1× 开始。

![聆听、主日信息和歌单](design/stream-05/手机-聆听.png)

**读经。** 一节中文紧接一节英文，可在两种语言间切换朗读。按经节写下多次感悟，标出今天想记住的一句话。笔记和标记存在当前设备，换机或清除数据前请导出。

![中英文对照与离线收听](design/stream-05/双语跟读与离线.png)

**把经文放回故事里。** 从「圣经 → 时间线」找到「保罗前往罗马」，在地图上看旅程，点开《使徒行传》28 章。地图离线可用，不需要访问设备位置。

![从时间线到可转动的地球，再回到经文](design/stream-05/圣经时空.png)

**看多伦多的天色。** 点首页顶部的天气，在「天光与天气」试试傍晚、飘雪和大风，再返回首页看教堂上空的变化。默认只向 Open-Meteo 查询多伦多天气，查询失败沿用设备时间。选择「仅使用设备时区」可记住关闭状态。

**从手机到大屏。** 同一套内容依据可用宽度重排。在平板上横竖切换，或用电脑把网页投到大屏，邀请小组一起阅读。

![平板上的时间线](design/stream-05/平板-圣经时间线.png)
![电脑上的首页](design/stream-05/网页-首页.png)

## 六分钟走一遍

| 时间 | 示范动作 | 可以这样讲 |
| --- | --- | --- |
| 0–1 分钟 | 首页滑动宣传栏，查看一场聚会，点「溪水旁」回首页 | “新来的朋友可以在这里找到聚会时间和地点。” |
| 1–2 分钟 | 第 85 期 → 西班牙游记 → 点照片 → 收藏 | “本期能读，也能把想再读的文章留下。” |
| 2–3 分钟 | 播放《西班牙游记》，收起播放条，再点聆听的橙色图标 | “读到一半可以接着听，收起以后也有声音。” |
| 3–4 分钟 | 圣经 → 诗篇 23 篇 → 中英对照，给第 1 节记两条感悟 | “同一句经文，在不同日子可以有不同的回应。” |
| 4–5 分钟 | 时间线 → 使徒与教会 → 保罗前往罗马 → 看地图 → 经文 | “这段旅程从哪里出发，又在哪里停留？” |
| 5–6 分钟 | 聆听 → 主日信息 → 加入喜欢或新歌单 → 下载 | “下次在车上想听哪一篇？” 无网时换用内置录音。 |

## 随包内容与测试范围

**体验包默认使用随包期刊。** 打开第 85 期、查看图片和搜索正文都可以断网完成。主日信息与中英文听经另有网络音源，播放成功也不能证明期刊后台已经连通。技术组可按[期刊服务联调说明](docs/OPERATIONS.md)单独验收。

| 范围 | 当前状态 |
| --- | --- |
| 随包内容 | 第 78–85 期，共 97 篇文章。内置欢迎语和《西班牙游记》两段音频。期号代表内置样本范围。 |
| 联网内容 | 254 条教会录音目录，音频按需获取。国语、英语听经支持下载。外站可用性及网页跨域限制要逐端验收。 |
| 圣经 | 简繁和合本、ASV 三份离线文本。中英对照和朗读跟随。英文真人录音为 WEB，与 ASV 用词有差异，真人朗读高亮为估时。 |
| 圣经时空 | 六个时期、38 个事件、42 个地点。其中 35 个事件可在地图查看。地点和连线为阅读示意。 |
| 个人资料 | 访客优先。收藏、笔记、歌单和进度按设备保存。Google、Facebook、邮箱凭据均已过期，入口只说明状态。 |
| 尚待完成 | 5070 实机合成与人工审听、R2 联通、正式服务与账号恢复、运营资料、正式签名和新版真机回归。本次没有发布。 |

## 新版技术架构

```mermaid
flowchart TD
  A["Expo Router · React Native · TypeScript"] --> B["Zustand 本机资料"]
  A --> C["Apollo Client"]
  A --> D["Swift / Android 播放服务"]
  A --> E["Three.js 独立地图"]
  B --> F["移动端 SQLite / 网页本地存储"]
  C --> G["Fastify · Mercurius"]
  G --> H["MongoDB Atlas"]
  G --> I["Redis 或内存缓存"]
  G --> J["有声期刊索引"]
  K["RTX 5070 · IndexTTS"] --> L["人工审听"]
  L --> M["Cloudflare R2"]
  L --> J
  M -.-> D
```

- 新页面统一在 `xishuipang-flat/src/app/`，手机使用底栏，宽屏采用侧栏。手势使用 Gesture Handler 和 Reanimated。插图使用 Expo Image。首页天气在原生端使用 Skia，网页使用 Canvas。
- 原刊、堂会消息、插画和矢量地理数据从 `design/stream-05` 生成。离线经文和主日目录沿用 `lib/scripture`。原生端只有地图页面需要 WebView。
- 读者可在「我的 → 迁移资料」核对和合并旧资料。内容迁移有本地备份，音频需重新下载。笔记和划线不上传到期刊后端。
- [真正连接 Atlas 的步骤和测试范围](docs/EXPO.md)与下方旧版命令分开。新开发版使用 `EXPO_PUBLIC_GRAPHQL_URL`，旧版使用 `STREAM_GRAPHQL_URL`。

## 旧版对照与接口验收

本机无数据库时，在 `xishuipang-flat/server` 目录装好依赖后运行 `npm run test:reader`。它使用随包的 8 期原稿模拟 MongoDB，实际调用 App 查询和 GraphQL 后端，并检查三端阅读。详见[模拟与真库验收](docs/OPERATIONS.md)。

已有 HTTPS 服务时设置 `STREAM_GRAPHQL_URL` 后重建，客户端会自动连接。直接用 Atlas 时，先按[只读验收说明](docs/OPERATIONS.md)配置 Mac 上的服务端 `.env`，再双击 [Check-GraphQL.command](mobile/Check-GraphQL.command)。在「关于与数据」查看当前来源和期数。打开随包范围以外的一篇文章，核对原图与搜索结果。切回离线不会停止播放。

## 旧版 WebView 联调

在 Mac 的项目根目录打开终端。需 Node 20+、FFmpeg、Xcode 与同一个可信局域网。首次在新机器构建要生成自己的本地密钥并安装配套开发包。

```sh
cd mobile
node build.cjs
node dev.cjs --check
lsof -nP -iTCP:4317 -sTCP:LISTEN
open -a "Google Chrome" Site/index.html
```

若端口空闲，双击 `mobile/Live-Preview.command` 或在该目录运行 `node dev.cjs` 并保持终端打开。已有本项目服务时沿用它。设备菜单进入「关于与数据 → 开发预览」，输入终端显示的 Mac 私网地址。改一行 JS，核对两台设备与网页标题的版本是否一致。原生代码、目录、图片、HTML 或图标改动需要重装。完整配置及故障处理见 [热刷新手册](mobile/README.md)。

## 重新制作短片

在 Mac 上准备 Node.js、Swift、FFmpeg、Clang、pkg-config、Cairo 和 librsvg。先生成静态应用，再从项目根目录运行下面的命令。手机和网页版从应用页面模型取景，平板地图和时间线使用 `mobile/tools/film` 内的矢量取景。界面或地图改版后应复核取景和点按位置。

```sh
bash mobile/tools/film.sh
# 有获准使用的配乐、短按键音时，在同一次构建后替换音轨
REMIX_ONLY=1 bash mobile/tools/film.sh /path/score.wav /path/tap.wav
```

MP4 和 GIF 在 `docs/media`，均不进入 App 安装包。默认配乐为 J. S. Bach《平均律钢琴曲集》第一卷《C 大调前奏曲》BWV 846，由 Kimiko Ishizaka 演奏（2015 年，[CC0 录音与出处](https://commons.wikimedia.org/wiki/File:Kimiko_Ishizaka_-_Bach_-_Well-Tempered_Clavier,_Book_1_-_01_Prelude_No._1_in_C_major,_BWV_846.ogg)）。技术包的 `mobile/tools/film/BWV846.ogg` 保留了[录音副本](https://github.com/Prajwal-Prathiksh/viewport/blob/main/site/audio/bach.ogg)的开头 20 秒。脚本剪去开头的静音，在《诗篇》朗读前降低钢琴音量，片尾淡出。更新短片后请重新生成交接包。

## 交接包与验收

```sh
cd mobile
node tests/cache.cjs
bash android/build.sh --test
bash android/release.sh
node store/preflight.cjs
cd ..
node mobile/tools/audio.cjs export all
node mobile/tools/handoff.cjs
```

需要完整的 [Android 构建工具](docs/TESTING.md)。`handoff/` 下会生成同工体验包、技术包、语音包和校验清单。各包均供内部使用。请按分工发送，勿分享整个开发目录、历史仓库、签名文件或环境配置。

教会已确认期刊、图片、讲道及圣经音频的分发和下载授权。另请存档模型条款和所选配音人的授权。待同工试读、神学与内容审校、技术验收和负责人确认后，再决定是否进入商店流程。

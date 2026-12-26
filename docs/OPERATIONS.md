# 技术同工交接 · 从模拟到送审

本次仅内部测试。正式站点、账户和商店操作留待负责人确认。体验版和静态网站可单独运行。正式登录、内容服务和语音制作是独立工作。

## 一　不依赖账号的本地体验

打开体验包 START.html 或技术包 docs/demo.html。要从源码构建，在 Mac 使用 Node 20+、Swift、FFmpeg 和 zip。以下命令在项目根目录运行。

```sh
(cd mobile && STREAM_RELEASE=1 node build.cjs)
python3 -m http.server 8080 --bind 127.0.0.1 --directory mobile/build/release/public
```

访问 http://127.0.0.1:8080/ ，检查首页、support.html 和 privacy.html。停止服务用 Ctrl+C。内置图文、地图和录音可直接演示。

## 二　验收原 GraphQL 服务

**有原服务地址时优先使用它。** 在项目根目录执行下面的命令前，将环境变量 `STREAM_GRAPHQL_URL` 设为实际的 HTTPS 查询地址，包含 `/graphql`。地址会进入客户端，不可带账号、密码、令牌或查询参数。只访问已有服务，无需在 Mac 启动 MongoDB。

```sh
cd xishuipang-flat/server
npm ci
npm run build
node verify-reader.mjs
cd ../../mobile
node build.cjs
```

**通过 Atlas 在 Mac 验收。** 保持 `STREAM_GRAPHQL_URL` 未设置。请管理员为原库配置只读用户，将 `MONGO_URI` 和 `MONGO_DB` 各写一行到 `xishuipang-flat/server/.env`。数据库名与 Atlas 实际大小写一致。旧备份里暴露过的密码须先轮换，勿复制旧的 CORS、JWT 或账号配置。不要把连接串写进 App、交接包或提交记录。

在 Mac 双击 [Check-GraphQL.command](../mobile/Check-GraphQL.command)。它检查依赖，构建开发网页，用原服务的 Fastify、Mercurius、解析器、DataLoader 和同一份客户端查询做只读验收。连库通过后打开 [本机预览](http://127.0.0.1:4000/)，保持终端运行。网页和接口同源，开发版自动接入。按 Ctrl+C 停止服务。脚本不会建索引、导入数据、修改用户或启用登录。

- `PASS` 中的 `catalogRecords` 是目录返回条数，`issues` 是应用展示的正整数期号数量。例子中，87 条记录包含第 0 期的空条目，书架显示 86 期。`catalogMs` 是这次总目录查询耗时，单位是毫秒。
- `latest` 和 `articles` 是最新期号及该期目录条数。`paragraphs` 只统计抽查的一篇原文。`searchHits` 是「祷告」的搜索结果数。`recordings` 只统计最新一期在服务端 TTS 索引中的录音，主日讲道、圣经朗读及其他期数不计入。该数字无法判断音频文件能否播放。
- 五类读取通常共发 5 次请求。目录超时重试一次时为 6 次。重复读取同一篇正文必须命中客户端缓存。若前端刚打开时显示随包期刊，可稍候再查看「菜单 → 关于与数据」。修改服务端源码后须在运行预览的终端按 Ctrl+C，再启动脚本。
- 在「关于与数据」确认显示 GraphQL 和期数。繁体模式优先读原刊繁体目录和正文。没有繁体目录或某篇没有繁体版本时，使用简体内容在设备上转换字形。繁体搜索无命中时会再查简体，有命中时保留繁体结果，两个索引的结果数可能不同。切到随包范围外的一期，打开正文和图片。切换简繁、搜索、收藏后回到离线版，核对原有播放进度和收藏。网络图片走原刊 CDN，单独检查图片加载。
- `FAIL MongoDB` 先看 DNS、Atlas 集群状态、网络访问名单和只读凭据。`FAIL volumes` 或 `FAIL volume` 核对库名、期号类型、Articles 与 TableOfContents。`FAIL search` 检查全文索引。验收程序不会代建索引。
- 只验证查询定义时在 server 目录运行 `npm run build && node verify-reader.mjs --contract`。该结果不代表已从数据库取回内容。

手机与平板使用可达的 HTTPS 接口。设置 `STREAM_GRAPHQL_URL` 后，在同一终端启动或重启 `node dev.cjs`。使用同一签名密钥的调试设备收到热刷新后会自动尝试连接。发布构建也要显式设置该变量。未配置地址或连接失败时保留随包内容，通过「关于与数据」查看和切换来源。主动选择离线后会记住这项偏好。

## 无需联网的后端模拟

在已装好依赖的 Mac 上，从项目根目录运行下面的命令。首次安装依赖需在 server 目录执行 `npm ci`。

```sh
cd xishuipang-flat/server
npm run test:reader
```

脚本使用已有的第 78–85 期数据，不读取 .env、不导入文章、不监听端口。App 查询经过 Fastify、Mercurius、原解析器和 DataLoader，MongoDB 集合由内存数据代替。检查每篇原文、图片字段、分页、缓存、缺失文章、访客权限和三端模拟阅读，包含正文存在标题字段的两封约稿信。搜索仅匹配字面文本，繁体由样本转换，录音只验证元数据。真实分词、连接权限、外部媒体和真机表现需另行验收。

## 可选的本机 MongoDB 模拟

另开终端，使用 Node 22 和独立的本机测试 MongoDB。先检查导入计划。脚本只操作本地 27017 端口的空 StreamReaderReview 库，不读取原始连接配置。不要把该端口转发到生产库。

```sh
cd xishuipang-flat/server
npm ci
npm run build
node test-cache.mjs
node seed-review.mjs
```

在本机确认测试 MongoDB 已启动、计划显示 8 期 97 篇。仅首次演练运行 `node seed-review.mjs --seed-local`，生成演示副本和字形转换的繁体样例，建立内容和全文索引。再次启动沿用测试库。如果中途失败，先检查已建集合，不要删除业务数据库。真实内容仍须使用原刊核校，中文全文分词也需专测。

```sh
export MONGO_URI=mongodb://127.0.0.1:27017
export MONGO_DB=StreamReaderReview
export HOST=127.0.0.1 PORT=4000 NODE_ENV=production
export CORS_ORIGINS=http://127.0.0.1:8080
export ENABLE_AUTH=false CATALOG_REVISION=review-1
npm start
```

另一终端先测试健康检查和查询。期数应为 85。若为空，检查 MONGO_DB、TableOfContents.volume 和 Articles.id。出现网络连接问题可继续用静态样本。

```sh
curl -fsS http://127.0.0.1:4000/health
curl -fsS http://127.0.0.1:4000/graphql -H 'Content-Type: application/json' \
  --data '{"query":"{latestVolume volumes(limit:2){id count subtitle}}"}'
```

**跨域设置。** 手机上的 localhost 指向手机本身。访问来源只列实际网页域名及测试确认的应用来源，Android 使用 https://appassets.androidplatform.net ，iOS 使用自定义 stream-app 协议，需在 WKWebView 核对实际 Origin。若来源被序列化成 null，先解决桥接与来源校验，不要全局放开 null。服务端只使用测试集合最小权限，Redis 可选。详见 [缓存说明](PERFORMANCE.md)。

## 三　更新期刊、聚会与录音

- 期刊快照由 design/stream-05/source/shared.cjs 组装。技术包带 catalog/base.json.gz，原开发目录也能从上一版快照导入。校对目录、文章编号、图片、署名和引用后重新构建。
- 聚会安排维护在 design/stream-05/catalog/services.json。核对地点和时区。请勿将聚会密码和成员资料写入公开目录。
- 在 design/stream-05 执行 `node source/sync.cjs --list --sunday` 可查看现有目录。获准更新时用 `node source/sync.cjs --refresh --list` 读取堂会官网并更新本地目录，检查变更。`node source/sync.cjs --sunday --download 1` 仅试下载一段到本机。不要将整个录音目录打进安装包。需要原生离线收听时由读者主动下载。
- [IndexTTS 和 R2](TTS.md) 使用单独的审听、上传和回退步骤。原始素材、样本声音、未审音频和 state.json 不放在网站上。

## 四　账号与密钥待办

| 服务 | 当前情况 | 恢复与验收 |
| --- | --- | --- |
| Google | 原凭据已过期 | 按平台重建 OAuth 客户端、回调及 Android 证书指纹。后端配置 GOOGLE_CLIENT_IDS，校验受众、身份、取消与过期。 |
| Facebook | 原凭据已过期 | 更新应用凭据、回调、测试账号和数据删除入口。在服务端配置 FACEBOOK_APP_ID、FACEBOOK_APP_SECRET。 |
| Email | 原邮件凭据已过期 | 接入下方邮件投递接口，确认发件人域名、模板和实测收信。验证码限时与限流逻辑已接入。旧 loginOrRegister 仅限显式测试，禁止作为真实认证。 |
| 会话和数据 | 访客模式，默认无 GraphQL Mutation | 真实账号恢复前补齐客户端授权回调、安全存储、刷新与撤销、注销和删除账号。JWT_SECRET 由服务端密钥管理器生成与轮换。读经感悟保持本机保存。 |

Expo 版可以从「我的 → 登录」进入。Google、Facebook、邮箱在没有配置时保持可见，显示未开放提示。旧 WebView 版仍仅保留入口和说明。

1. MongoDB 只读演示环境保持不变。请在独立 HTTPS 测试环境配置 `ENABLE_AUTH=true` 和独立的强随机 `JWT_SECRET`（至少 32 个字符）。账号服务需要读写 Users、Favorites 和验证码限流集合并创建索引。先在无生产数据的测试库执行 `npm run build && npm start`。只读脚本不会开启登录功能。
2. Expo 客户端设置 `EXPO_PUBLIC_GRAPHQL_URL` 指向 HTTPS 地址的 `/graphql`，并设置 `EXPO_PUBLIC_ACCOUNTS=true`。为各端分别提供 `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`、`EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`、`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` 和 `EXPO_PUBLIC_FACEBOOK_APP_ID`。客户端不放私钥。更新原生授权回调和 URL Scheme 后重新构建并验证返回 App，Facebook 原生默认使用 `fb<应用ID>://authorize`。测试拒绝授权、过期、离线和重新登录。本机默认配置下无需这些值。
3. 邮箱投递使用自有 HTTPS 网关。仅在服务端配置 `EMAIL_DELIVERY_URL` 和 `EMAIL_DELIVERY_KEY`。网关接受带 Bearer 认证的 POST，JSON 字段为 `to`、`code` 和 `expiresInSeconds`，受理成功返回 2xx。网关负责邮件模板和实际投递，请勿记录验证码。验证码有效期 5 分钟，每个验证码最多尝试 5 次，未消费时重发间隔 60 秒。每个来源 IP 每 10 分钟时段最多请求 10 次，使用反向代理时需验收客户端 IP 识别。
4. 登录成功返回首页。预览版只在内存中保留本次会话，关闭进程或重载网页需重新登录。退出会清除客户端会话，服务端令牌撤销仍待接入。相同邮箱的不同登录方式不自动合并，历史无 providerId 的账号需单独核对归属。本机笔记、收藏与歌单不上传，同一设备上的不同账号共用这份本机资料。
5. 在 `xishuipang-flat/server` 执行 `npm run build && node test-accounts.mjs`。用模拟的登录平台、邮件网关和数据库检查 GraphQL，不会真实发信。需要完成真机回调及真实邮箱收信后再考虑对外开放。

确认是否需提供符合 Apple 审核要求的等效登录选项。不要将用户邮箱、令牌或私密笔记写入测试报告。参考 [Google OAuth](https://developers.google.com/identity/protocols/oauth2/web-server) 和 [Apple 审核指南](https://developer.apple.com/app-store/review/guidelines/)。

**交接安全**　历史开发仓库中曾跟踪环境备份。先由数据库管理员轮换旧凭据，核对访问记录和权限，另行处理 Git 历史及备份副本。仅分发按清单生成的内部压缩包。不要分享整个旧仓库。勿复制个人签名、调试私钥、.env、数据库地址或带密钥的终端截图。

## 五　获准后再部署测试站

1. 负责人提供运营主体 STREAM_OPERATOR、支持邮箱 STREAM_SUPPORT_EMAIL、拟使用的 HTTPS 地址 STREAM_SUPPORT_URL 和 STREAM_PRIVACY_URL。先在测试环境配置，实际验证收信和链接。
2. 固定内容修订号、API 与媒体源配置，重跑测试及 `STREAM_RELEASE=1 node build.cjs`。仅将 mobile/build/release/public 作为静态根目录，或在 [Cloudflare Pages](https://developers.cloudflare.com/pages/get-started/direct-upload/) 中使用 StreamReader-web.zip。先完成预览访问控制，确认资源体积符合限制，禁止上传项目根目录。
3. 从手机网络打开受限预览站，检查缓存头、媒体范围请求、跨域、登录关闭状态、官网跳转、隐私和帮助链接。做一次备份还原和回退演练。保留上版站点、媒体前缀和清单，异常时一起恢复。
4. 同工按 [测试表](TESTING.md) 清点真机结果。编辑复核期刊、地图与音频。指定负责人书面确认版本、版权记录、运营主体、数据处理和支持渠道。

## 六　商店前检查，仅供后续操作

- iOS 标识 com.xishuipang.reader。开发用 Personal Team 不用于发布。使用教会获授权团队和可用的 Xcode 运行时。在 mobile 中设置 STREAM_APPLE_TEAM 后运行 `bash ios/archive.sh`，检查归档签名、图标、PrivacyInfo.xcprivacy、后台音频和权限说明。无团队时脚本仅尝试本地未签名归档。
- Android 标识 org.stream.audio。确认商店现有应用归属及版本号。正式环境配置 STREAM_UPLOAD_KEYSTORE、STREAM_UPLOAD_ALIAS、STREAM_STORE_PASS、STREAM_KEY_PASS，再运行 `bash android/release.sh`。密钥保存在项目外。检查签名证书、通知、后台播放、系统返回、横竖屏和目标 API。
- 在同一组配置下重建各端，运行 `node store/preflight.cjs --submission`。该命令只检查本地材料。缺少正式包、签名、运营联系方式或公开页面地址时应失败。预检不能代替审核或真机验收。
- 商店图标来自 mobile/store/icon.jpg，Apple 1024 方图在 mobile/ios/Assets.xcassets/AppIcon.appiconset/Stream.png，Play 512 方图在 mobile/store/play-icon.png。产品图册供讲解，正式截图要在最终构建重新采集。核对商店说明、年龄分级、隐私披露、无障碍、内容许可、审核员访问路径和账号删除功能。
- 确认后再单独决定是否使用 TestFlight 和 Google Play 内部测试。收齐反馈后由授权负责人决定公开发布。本项目脚本不包含自动提审。

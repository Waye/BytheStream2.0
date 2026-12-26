# 技术同工交接 · 从内测到送审

当前只做内测。先从[同工试用](TESTING.md)与[开发手册](EXPO.md)开始。所有命令默认从仓库根目录运行。

## 一　本地预览

使用 Node 20.19.4，在 `xishuipang-flat` 和它的 `server` 子目录分别运行 `npm ci`。回到 `xishuipang-flat` 运行 `npm run web` 或按手册构建原生客户端。需要本地自动化时运行 `bash scripts/check-reader.sh`，不连接真实数据库。演示包只包含图册与短片等材料，实际功能请在 Expo 中验收。

## 二　只读验收 GraphQL

使用已有 HTTPS 服务时，先将 `STREAM_GRAPHQL_URL` 设置为实际地址，包含 `/graphql`，不能含凭据或参数。执行 `bash mobile/Check-GraphQL.command`。脚本用新版 Apollo 发送目录、单期列表、正文、搜索和音频查询，再重复读取正文验证缓存。若要在预览应用使用此服务，请在启动 Metro 前设置 `EXPO_PUBLIC_GRAPHQL_URL`。

直接验收 Atlas 时，请用已轮换密码的只读账号，在 `xishuipang-flat/server/.env` 分行配置 `MONGO_URI` 与 `MONGO_DB`，数据库名区分大小写。先停止本机占用 4000 端口的旧预览，再执行以下命令。

```bash
unset STREAM_GRAPHQL_URL
bash mobile/Check-GraphQL.command
```

通过后保持终端运行，另开终端执行 `bash xishuipang-flat/Preview.command`。接口为 `http://127.0.0.1:4000/graphql`，网页为 [localhost:8081](http://localhost:8081/)。脚本只取数据库配置，不启用登录。旧服务端进程改代码后需重启。现场反馈只需 PASS 的统计值，勿贴连接串。若目录有 86 期，随包内容只有 8 期，打开第 86 期是一个有效的联网检查。最新一期录音列表可以为空。

## 可选的本机 MongoDB 模拟

另开终端，使用 Node 20.19.4 和独立的本机测试 MongoDB。先检查导入计划。脚本只操作本地 27017 端口的空 StreamReaderReview 库，不读取原始连接配置。不要把该端口转发到生产库。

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
export CORS_ORIGINS=http://localhost:8081
export ENABLE_AUTH=false CATALOG_REVISION=review-1
npm start
```

另一终端先测试健康检查和查询。期数应为 85。若为空，检查 MONGO_DB、TableOfContents.volume 和 Articles.id。出现网络连接问题可继续用静态样本。

```sh
curl -fsS http://127.0.0.1:4000/health
curl -fsS http://127.0.0.1:4000/graphql -H 'Content-Type: application/json' \
  --data '{"query":"{latestVolume volumes(limit:2){id count subtitle}}"}'
```

**跨域设置。** 手机上的 localhost 指向设备自身。OPPO 可用 USB 转发，iPhone 使用可达的 HTTPS 测试服务。服务端 CORS 仅列实际网页来源。Redis 可选，详见[缓存说明](PERFORMANCE.md)。

## 三　更新期刊、聚会与录音

- 期刊快照来自 `design/stream-05/catalog/base.json.gz`，应用和配音脚本共用 `src/articleModel.ts`。校对目录、文章编号、图片、署名和引用后重新构建。
- 聚会安排维护在 design/stream-05/catalog/services.json。核对地点和时区。请勿将聚会密码和成员资料写入公开目录。
- 在 design/stream-05 执行 `node source/sync.cjs --list --sunday` 可查看现有目录。获准更新时用 `node source/sync.cjs --refresh --list` 读取堂会官网并更新本地目录，检查变更后再执行 `node source/sync.cjs --apply` 更新客户端索引。`node source/sync.cjs --sunday --download 1` 仅试下载一段到本机。不要将整个录音目录打进安装包。需要原生离线收听时由读者主动下载。
- [IndexTTS 和 R2](TTS.md) 使用单独的审听、上传和回退步骤。原始素材、样本声音、未审音频和 state.json 不放在网站上。

## 四　账号与密钥待办

| 服务 | 当前情况 | 恢复与验收 |
| --- | --- | --- |
| Google | 原凭据已过期 | 按平台重建 OAuth 客户端、回调及 Android 证书指纹。后端配置 GOOGLE_CLIENT_IDS，校验受众、身份、取消与过期。 |
| Facebook | 原凭据已过期 | 更新应用凭据、回调、测试账号和数据删除入口。在服务端配置 FACEBOOK_APP_ID、FACEBOOK_APP_SECRET。 |
| Email | 原邮件凭据已过期 | 接入下方邮件投递接口，确认发件人域名、模板和实测收信。验证码限时与限流逻辑已接入。旧 loginOrRegister 仅限显式测试，禁止作为真实认证。 |
| 会话和数据 | 访客模式，默认无 GraphQL Mutation | 真实账号恢复前补齐客户端授权回调、安全存储、刷新与撤销、注销和删除账号。JWT_SECRET 由服务端密钥管理器生成与轮换。读经感悟保持本机保存。 |

Expo 版可以从「我的 → 登录」进入。Google、Facebook、邮箱在没有配置时保持可见，显示未开放提示。

1. MongoDB 只读演示环境保持不变。请在独立 HTTPS 测试环境配置 `ENABLE_AUTH=true` 和独立的强随机 `JWT_SECRET`（至少 32 个字符）。账号服务需要读写 Users、Favorites 和验证码限流集合并创建索引。先在无生产数据的测试库执行 `npm run build && npm start`。只读脚本不会开启登录功能。
2. Expo 客户端设置 `EXPO_PUBLIC_GRAPHQL_URL` 指向 HTTPS 地址的 `/graphql`，并设置 `EXPO_PUBLIC_ACCOUNTS=true`。为各端分别提供 `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`、`EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`、`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` 和 `EXPO_PUBLIC_FACEBOOK_APP_ID`。客户端不放私钥。更新原生授权回调和 URL Scheme 后重新构建并验证返回 App，Facebook 原生默认使用 `fb<应用ID>://authorize`。测试拒绝授权、过期、离线和重新登录。本机默认配置下无需这些值。
3. 邮箱投递使用自有 HTTPS 网关。仅在服务端配置 `EMAIL_DELIVERY_URL` 和 `EMAIL_DELIVERY_KEY`。网关接受带 Bearer 认证的 POST，JSON 字段为 `to`、`code` 和 `expiresInSeconds`，受理成功返回 2xx。网关负责邮件模板和实际投递，请勿记录验证码。验证码有效期 5 分钟，每个验证码最多尝试 5 次，未消费时重发间隔 60 秒。每个来源 IP 每 10 分钟时段最多请求 10 次，使用反向代理时需验收客户端 IP 识别。
4. 登录成功返回首页。预览版只在内存中保留本次会话，关闭进程或重载网页需重新登录。退出会清除客户端会话，服务端令牌撤销仍待接入。相同邮箱的不同登录方式不自动合并，历史无 providerId 的账号需单独核对归属。本机笔记、收藏与歌单不上传，同一设备上的不同账号共用这份本机资料。
5. 在 `xishuipang-flat/server` 执行 `npm run build && node test-accounts.mjs`。用模拟的登录平台、邮件网关和数据库检查 GraphQL，不会真实发信。需要完成真机回调及真实邮箱收信后再考虑对外开放。

确认是否需提供符合 Apple 审核要求的等效登录选项。不要将用户邮箱、令牌或私密笔记写入测试报告。参考 [Google OAuth](https://developers.google.com/identity/protocols/oauth2/web-server) 和 [Apple 审核指南](https://developer.apple.com/app-store/review/guidelines/)。

**交接安全**　历史开发仓库中曾跟踪环境备份。先由数据库管理员轮换旧凭据，核对访问记录和权限，另行处理 Git 历史及备份副本。仅分发按清单生成的内部压缩包。不要分享整个旧仓库。勿复制个人签名、调试私钥、.env、数据库地址或带密钥的终端截图。

## 五　获准后再部署测试站

1. 负责人确认运营主体、支持邮箱、帮助与隐私地址。核对真实收信和链接。
2. 固定内容修订号、API 和媒体配置，重跑验收。将 `EXPO_PUBLIC_GRAPHQL_URL` 指向测试服务。在 `xishuipang-flat` 运行 `npm run export:web`，只取 `dist/` 部署到已限制访问的测试站，所有页面路由回退到 index.html。禁止上传整个工作目录。
3. 在手机网络下检查缓存、媒体范围请求、跨域、登录关闭状态、官网跳转和隐私入口。保留上版站点、媒体前缀和清单，练习回退。
4. 同工按[测试表](TESTING.md)记录真机结果。编辑核对期刊、地图和音频，负责人确认版本、授权、数据处理及支持渠道。

## 六　商店前检查，仅供后续操作

- 预览标识为 `com.xishuipang.reader.preview`。先确定正式标识、旧版升级方案和商店账号归属，确认当前 SDK、目标 API、依赖和签名要求，再生成正式原生工程。历史宿主的发布脚本不适用于 Expo。
- iOS 使用教会授权团队，核查归档、隐私清单、图标、后台音频、登录回调和权限说明。Android 核对密钥、应用签名、通知、后台播放、系统返回与横竖屏。密钥留在受控环境。
- 核对商店图标原件 `mobile/store/icon.jpg`，正式截图取自最终构建。逐项复核年龄分级、隐私披露、无障碍、内容许可、审核员访问路径和账号删除功能。
- 确认后再单独决定是否使用 TestFlight 和 Google Play 内部测试。未执行上传或提审。

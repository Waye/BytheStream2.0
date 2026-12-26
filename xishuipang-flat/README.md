# 溪水旁 · Expo 三端应用

[产品与演示](../README.md) · [安装、联调、迁移、回归测试](../docs/EXPO.md) · [期刊语音制作](../docs/TTS.md)

```bash
# 从本目录开始，保留上级的 design/stream-05
npm ci
# 仅试网页可跳过下一行
(cd server && npm ci)
npm run web
```

完整开发客户端需要原生构建。已完成首次安装的 Mac 运行 `bash Preview.command`。新包使用 `com.xishuipang.reader.preview`，可与原版并存。不要用 Expo Go 替代含原生播放器的客户端。

## 开发与复测

- **启动热更新**　已完成开发构建时运行 `bash Preview.command`。在另一个终端运行 `bash OPPO.command` 连接平板，或用 `bash Check-OPPO.command` 检查端口和预览状态。iPhone 真机需要签名及局域网 Metro，按[真机步骤](../docs/EXPO.md)操作。
- **离线验收**　装好前后端开发依赖和 sqlite3 后运行 `bash scripts/check-reader.sh`。先生成内容，再检查类型、GraphQL、本机缓存与迁移、播放器、地图、配音稿及三端导出。结果在 `.expo/reader-export/`，不含可直接安装的原生包。
- **真实期刊**　运行 `bash ../mobile/Check-GraphQL.command`。使用只读 Atlas 或已有 HTTPS 服务，参数见[部署手册](../docs/OPERATIONS.md)。客户端从 `EXPO_PUBLIC_GRAPHQL_URL` 读公开地址。服务器凭据只放在服务端。
- **刷新主日信息**　从 `../design/stream-05/` 运行 `node source/sync.cjs --refresh --list`，核对后再执行 `node source/sync.cjs --apply` 更新 Expo 索引。请勿分发本机下载缓存。
- **资料升级**　旧 App 与 Preview 的存储区不同。先在旧版导出，在「我的 → 迁移资料」核对再合并。新应用保留旧格式读取器，离线音频需要重新下载。

## 代码目录

| 目录 | 用途 |
| --- | --- |
| `src/app/` | Expo Router 入口与各详情页。仓库原有的顶层 `app/` 保留供历史实现对照。 |
| `src/magazine.tsx`、`src/listen.tsx`、`src/bible.tsx`、`src/profile.tsx` | 五个主栏目、宽窄布局和共用交互 |
| `src/personal/` | 资料校验、迁移、Zustand、SQLite 和浏览器存储 |
| `lib/graphql/`、`src/data.ts`、`src/articleModel.ts` | Apollo 缓存、按需查询与原刊回退 |
| `modules/stream-playback/`、`lib/playback/`、`lib/scripture/` | 原生播放会话、离线音频、经文和跟读 |
| `scripts/prepare-reader.cjs`、`scripts/globe.ts` | 从同一个内容源生成资源、经文索引和独立 Three.js 页面 |
| `server/`、`tts/` | Fastify GraphQL 服务与独立的语音工作流 |

修改完资源后运行 `npm run reader:prepare`。不要直接改 `src/generated/`、`ios/`、`android/`。签名资料、环境变量、原始录音和用户备份都留在受控的本机环境。

# 溪水旁 · Expo 三端应用

[产品与演示](../README.md) · [安装、联调、迁移、回归测试](../docs/EXPO.md) · [期刊语音制作](../docs/TTS.md)

```bash
# 从本目录开始，保留上级的 design/stream-05
npm ci
npm run web
```

完整开发客户端需要原生构建。已完成首次安装的 Mac 运行 `bash Preview.command`。新包使用 `com.xishuipang.reader.preview`，可与原版并存。不要用 Expo Go 替代含原生播放器的客户端。

| 目录 | 用途 |
| --- | --- |
| `src/app/` | Expo Router 入口与各详情页。仓库原有的顶层 `app/` 保留供历史实现对照。 |
| `src/magazine.tsx`、`src/listen.tsx`、`src/bible.tsx`、`src/profile.tsx` | 五个主栏目、宽窄布局和共用交互 |
| `src/personal/` | 资料校验、迁移、Zustand、SQLite 和浏览器存储 |
| `lib/graphql/`、`src/data.ts` | Apollo 缓存、按需查询与原刊回退 |
| `modules/stream-playback/`、`lib/playback/`、`lib/scripture/` | 原生播放会话、离线音频、经文和跟读 |
| `scripts/prepare-reader.cjs`、`scripts/globe.ts` | 从同一个内容源生成资源、经文索引和独立 Three.js 页面 |
| `server/`、`tts/` | Fastify GraphQL 服务与独立的语音工作流 |

修改完资源后运行 `npm run reader:prepare`。不要直接改 `src/generated/`、`ios/`、`android/`。签名资料、环境变量、原始录音和用户备份都留在受控的本机环境。

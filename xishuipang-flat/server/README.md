# 溪水旁 GraphQL 服务

服务端使用 Fastify、Mercurius、TypeScript 和 MongoDB。客户端在 `../lib/graphql/queries.ts` 定义查询，在 `../src/articleModel.ts` 整理正文。只读验收复用这两份代码及 Apollo Client。

## 本地回归

从 `xishuipang-flat` 开始。使用 Node 20.19.4，开发测试需要安装前后端依赖。以下命令使用随包内容和模拟集合，不连接业务库。

```bash
npm ci
cd server
npm ci
npm run test:reader
node test-cache.mjs
node test-accounts.mjs
node verify-reader.mjs --contract
node seed-review.mjs
```

## 使用真实数据

在仓库根目录执行 `bash mobile/Check-GraphQL.command`。连接已部署服务时，提供指向 HTTPS 接口的 `STREAM_GRAPHQL_URL`。本机直连 Atlas 时，使用只读账号，在本目录 `.env` 中按行配置 `MONGO_URI` 与 `MONGO_DB`。验收脚本不创建集合或索引。通过后，本机模式保持 `127.0.0.1:4000` 运行，提供 `/graphql` 和 `/health`。远程模式验证完成后退出。客户端的公开 API 地址使用 `EXPO_PUBLIC_GRAPHQL_URL`。

```graphql
query CheckCatalog {
  latestVolume
  volumes(offset: 0, limit: 6) { id subtitle count coverImage }
  search(query: "祷告", limit: 3) { total articles { volume slug title } }
}
```

## 测试服务

- 在本目录中执行 `npm run build && npm start`，开发调试用 `npm run dev`。配置 `NODE_ENV`、`HOST`、`PORT`、`CORS_ORIGINS`。开发服务提供 GraphiQL，生产环境关闭。
- `Articles` 与 `TableOfContents` 对应文章和目录。集合索引调整需单独评估。可选 `REDIS_URL`，未配置时使用进程内缓存。更新期刊时切换 `CATALOG_REVISION` 并重启服务。
- 默认访客只读。开启账号功能会创建用户及收藏等索引，请先在独立测试库操作。Google、Facebook 与邮箱凭据待恢复。详细参数见[部署手册](../../docs/OPERATIONS.md)。
- 有声期刊使用 `AUDIO_BASE_URL` 和 `AUDIO_STATE_PATH`。严格区分待审稿与已审核的 `published.json`，按[配音流程](../../docs/TTS.md)校验后再切换。

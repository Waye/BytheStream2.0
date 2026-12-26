import 'dotenv/config';
import { createServer } from './server.js';
import { connectMongo, closeMongo, col } from './db.js';
import { initAudioState } from './audio.js';
import { emailEnabled, ensureEmailIndexes } from './email.js';
import { initCache } from './cache.js';
async function ensureIndexes() {
  // Users: provider+providerId 唯一（仅 providerId 存在时生效，兼容 email-only 老数据）
  await col('Users').createIndex(
    { provider: 1, providerId: 1 },
    { unique: true, partialFilterExpression: { providerId: { $exists: true } } },
  );
  await col('Users').createIndex({ email: 1 }, { sparse: true });
  await col('Users').createIndex({ id: 1 }, { unique: true });

  // Favorites（只存文章）
  await col('Favorites').createIndex(
    { userId: 1, articleId: 1 },
    { unique: true },
  );
  await col('Favorites').createIndex({ userId: 1, createdAt: -1 });

  console.log('✓ Indexes ensured');
}

async function main() {
  // ---- 基础设施 ----
  await connectMongo();
  initAudioState();
  await initCache();
  // A guest-only instance does not need write access to users or favorites.
  const accounts = process.env.ENABLE_AUTH === 'true';
  if (accounts) {
    if ((process.env.JWT_SECRET || '').length < 32) throw new Error('Configure JWT_SECRET first');
    await ensureIndexes();
    if (emailEnabled()) await ensureEmailIndexes();
  }

  // ---- Fastify ----
  const app = await createServer(accounts);

  const port = parseInt(process.env.PORT || '4000', 10);
  const host = process.env.HOST || '127.0.0.1';

  await app.listen({ port, host });
  console.log(`\n🚀 GraphQL server ready at http://localhost:${port}/graphiql\n`);

  const shutdown = async () => {
    console.log('\nShutting down...');
    await app.close();
    await closeMongo();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Server startup failed:', err.code || err.name);
  process.exit(1);
});

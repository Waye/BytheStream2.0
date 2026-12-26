import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import mercurius from 'mercurius';
import { typeDefs } from './schema.js';
import { resolvers } from './resolvers.js';
import { createLoaders } from './loaders.js';
import { parseAuthHeader } from './auth.js';

declare module 'mercurius' {
  interface MercuriusContext {
    loaders: ReturnType<typeof createLoaders>;
    userId?: number;
    accounts: boolean;
    ip: string;
  }
}

export async function createServer(accounts = false, logger = true) {
  const app = Fastify({ logger });

  const origins = (process.env.CORS_ORIGINS || 'http://localhost:8081')
    .split(',')
    .map(s => s.trim());

  await app.register(cors, {
    origin: origins,
    credentials: true,
  });

  await app.register(rateLimit, {
    max: 100,
    timeWindow: '1 minute',
  });

  // ---- GraphQL ----
  const { Mutation, ...readOnly } = resolvers;
  await app.register(mercurius, {
    schema: accounts ? typeDefs : typeDefs.replace(/type Mutation\s*\{[\s\S]*?\}/, ''),
    resolvers: accounts ? resolvers : readOnly,
    graphiql: logger && process.env.NODE_ENV !== 'production',
    context: (req) => {
      const authHeader = req.headers['authorization'] as string | undefined;
      const payload = accounts ? parseAuthHeader(authHeader) : null;
      return {
        loaders: createLoaders(),
        userId: payload?.userId,
        accounts, ip: req.ip,
      };
    },
  });

  app.get('/health', async () => ({ ok: true, ts: Date.now() }));

  return app;
}

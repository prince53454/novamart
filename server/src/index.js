import { createApp } from './app.js';
import { connectDB } from './db.js';
import { env } from './config/env.js';

const start = async () => {
  await connectDB();
  const app = createApp();
  app.listen(env.PORT, '0.0.0.0', () => {
    console.log(`[api] NOVAMART API on http://0.0.0.0:${env.PORT}`);
  });
};

start().catch((err) => {
  console.error('[api] failed to start', err);
  process.exit(1);
});

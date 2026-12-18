import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { dbInstance } from './src/backend/persistence.ts';
import { createApiApp } from './src/backend/app.ts';
import { assertProductionReadyOrThrow } from './src/backend/env.ts';
import { runWorkerTick, runResearchTick } from './src/backend/worker.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const storageStatus = await dbInstance.initMongoStorage();
  // Fail closed in production if required secrets or MongoDB Atlas are unavailable
  assertProductionReadyOrThrow(storageStatus);
  await runWorkerTick();
  const monitorTimer = setInterval(() => {
    void runWorkerTick().catch(() => console.error('Background job tick failed'));
  }, 60_000);
  monitorTimer.unref();
  setInterval(() => { void runResearchTick().catch(() => console.error("Research worker tick failed")); }, 5000).unref();

  const app = createApiApp();

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `FounderOps server running on http://0.0.0.0:${PORT} [storage=${storageStatus.storageEngine}, mongoConnected=${storageStatus.mongoConnected}]`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

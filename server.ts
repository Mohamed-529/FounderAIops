import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { dbInstance } from './src/backend/persistence.ts';
import { createApiApp } from './src/backend/app.ts';
import { assertProductionReadyOrThrow } from './src/backend/env.ts';
import { runAutonomousExpiryMonitor } from './src/backend/regression.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const storageStatus = await dbInstance.initMongoStorage();
  // Fail closed in production if required secrets or MongoDB Atlas are unavailable
  assertProductionReadyOrThrow(storageStatus);
  dbInstance.getDb();

  // Startup durability recovery: recover stale running jobs after crash/restart
  dbInstance.recoverStaleRunningJobs();

  // Autonomous background regression monitor: detects expired evidence without manual recalculation
  runAutonomousExpiryMonitor();
  const monitorTimer = setInterval(() => {
    runAutonomousExpiryMonitor();
  }, 60_000);
  monitorTimer.unref();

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

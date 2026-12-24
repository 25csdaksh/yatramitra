import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { runSeed } from './scripts/seed.js';

async function bootstrap() {
  await connectDatabase();

  if (env.AUTO_SEED_DEMO) {
    await runSeed();
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(
      `Yatra Mitra API running on http://localhost:${env.PORT} (Docs: http://localhost:${env.PORT}/api/docs, Demo Mode: ${env.DEMO_MODE})`
    );
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Graceful shutdown initiated...');
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((err) => {
  logger.fatal({ err }, 'Fatal error starting Yatra Mitra API');
  process.exit(1);
});

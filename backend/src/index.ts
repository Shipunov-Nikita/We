import { createServer } from 'http';
import app from './app';
import { env } from './config/env';
import { testDatabaseConnection } from './config/database';
import { testRedisConnection } from './config/redis';
import { ensureBucket } from './config/minio';
import { initSocketServer } from './websocket';

async function bootstrap(): Promise<void> {
  console.log(`We API стартует на ${env.NODE_ENV}`);

  await testDatabaseConnection();
  await testRedisConnection();
  await ensureBucket();

  const httpServer = createServer(app);
  initSocketServer(httpServer);

  httpServer.listen(env.BACKEND_PORT, () => {
    console.log(`We API порт ${env.BACKEND_PORT}`);
    console.log(`WebSocket запущен на порту ${env.BACKEND_PORT}`);
    console.log(`Проверка состояния: http://localhost:${env.BACKEND_PORT}/health`);
  });
}

bootstrap().catch((error) => {
  console.error('Ошибка старта сервера:', error);
  process.exit(1);
});

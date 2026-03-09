import Redis from 'ioredis';
import { env } from './env';

const redis = new Redis({
  host: env.REDIS_HOST,
  port: env.REDIS_PORT,
  password: env.REDIS_PASSWORD || undefined,

  retryStrategy(times: number) {
    if (times > 10) {
      console.error('Redis: максимальное количество попыток подключения исчерпано');
      return null; 
    }
    const delay = Math.min(times * 200, 3000);
    return delay;
  },

  keyPrefix: 'we:',
});

redis.on('connect', () => {
  console.log('Redis подключен успешно');
});

redis.on('error', (error) => {
  console.error('Redis ошибка:', error.message);
});

export async function testRedisConnection(): Promise<void> {
  try {
    await redis.ping();
    console.log('Redis пинг: OK');
  } catch (error) {
    console.error('Redis пинг не удался:', error);
    throw error;
  }
}

export default redis;

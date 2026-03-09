import * as Minio from 'minio';
import { env } from './env';

const minioClient = new Minio.Client({
  endPoint: env.MINIO_ENDPOINT,
  port: env.MINIO_PORT,
  useSSL: false,
  accessKey: env.MINIO_ROOT_USER,
  secretKey: env.MINIO_ROOT_PASSWORD,
});

export async function ensureBucket(): Promise<void> {
  const exists = await minioClient.bucketExists(env.MINIO_BUCKET);
  if (!exists) {
    await minioClient.makeBucket(env.MINIO_BUCKET);
    console.log(`MinIO бакет '${env.MINIO_BUCKET}' создан`);
  } else {
    console.log(`MinIO бакет '${env.MINIO_BUCKET}' найден`);
  }
}

export default minioClient;

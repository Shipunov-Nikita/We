import mysql from 'mysql2/promise';
import { env } from './env';

const pool = mysql.createPool({
  host: env.MYSQL_HOST,
  port: env.MYSQL_PORT,
  database: env.MYSQL_DATABASE,
  user: env.MYSQL_USER,
  password: env.MYSQL_PASSWORD,
  connectionLimit: 25,
  waitForConnections: true,
  queueLimit: 0,
  dateStrings: true,
  namedPlaceholders: false,
});

export async function testDatabaseConnection(): Promise<void> {
  try {
    const connection = await pool.getConnection();
    console.log('MySQL подключена успешно');
    connection.release();
  } catch (error) {
    console.error('MySQL ошибка:', error);
    throw error;
  }
}

export default pool;

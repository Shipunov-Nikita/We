import db from '../../config/database';

// Миграция: удаляем таблицу locations — геолокация теперь хранится в Redis
export async function up(): Promise<void> {
  await db.execute('DROP TABLE IF EXISTS locations');
  console.log('  Таблица locations удалена — геоданные теперь в Redis');
}

export async function down(): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS locations (
      user_id INT NOT NULL,
      location POINT NOT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      accuracy DECIMAL(5,2) DEFAULT NULL,
      PRIMARY KEY (user_id),
      SPATIAL INDEX idx_location_point (location),
      CONSTRAINT fk_location_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

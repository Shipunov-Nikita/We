import db from '../../config/database';

export async function up(): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS music_tracks (
      id INT NOT NULL AUTO_INCREMENT,
      couple_id INT NOT NULL,
      uploaded_by INT NOT NULL,
      title VARCHAR(255) NOT NULL,
      artist VARCHAR(255) DEFAULT '',
      duration INT DEFAULT 0,
      file_key VARCHAR(512) NOT NULL,
      file_size INT DEFAULT 0,
      mime_type VARCHAR(50) DEFAULT 'audio/mpeg',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_tracks_couple (couple_id),
      KEY idx_tracks_uploaded (uploaded_by),
      CONSTRAINT fk_tracks_couple FOREIGN KEY (couple_id) REFERENCES couples(id) ON DELETE CASCADE,
      CONSTRAINT fk_tracks_user FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

export async function down(): Promise<void> {
  await db.execute('DROP TABLE IF EXISTS music_tracks');
}

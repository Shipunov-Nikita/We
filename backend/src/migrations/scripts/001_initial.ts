import db from '../../config/database';

export async function up(): Promise<void> {
  const [tables] = await db.execute(
    "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'"
  );

  if ((tables as unknown[]).length > 0) {
    console.log('  Tables already exist (init.sql was executed). Skipping.');
    return;
  }

  const statements = [
    `CREATE TABLE IF NOT EXISTS users (
      id INT NOT NULL AUTO_INCREMENT,
      email VARCHAR(100) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      partner_id INT DEFAULT NULL,
      is_premium BOOLEAN DEFAULT FALSE,
      name VARCHAR(100) DEFAULT 'User',
      birthday TIMESTAMP NULL DEFAULT NULL,
      premium_until TIMESTAMP NULL DEFAULT NULL,
      gender VARCHAR(1) DEFAULT NULL,
      avatar VARCHAR(255) DEFAULT NULL,
      accent_color VARCHAR(7) DEFAULT '#FF4D6D',
      background_color VARCHAR(7) DEFAULT '#FFFFFF',
      theme_mode ENUM('light', 'dark', 'system') DEFAULT 'system',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uk_user_email (email),
      KEY idx_user_partner (partner_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS couples (
      id INT NOT NULL AUTO_INCREMENT,
      user1_id INT NOT NULL,
      user2_id INT NOT NULL,
      first_day TIMESTAMP NULL DEFAULT NULL,
      status ENUM('pending', 'active', 'paused', 'broken') DEFAULT 'pending',
      invite_code VARCHAR(20) DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uk_invite_code (invite_code),
      KEY idx_couple_user1 (user1_id),
      KEY idx_couple_user2 (user2_id),
      CONSTRAINT fk_couple_user1 FOREIGN KEY (user1_id) REFERENCES users(id) ON DELETE CASCADE,
      CONSTRAINT fk_couple_user2 FOREIGN KEY (user2_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS partner_actions (
      id INT NOT NULL AUTO_INCREMENT,
      from_user_id INT NOT NULL,
      to_user_id INT NOT NULL,
      action_type ENUM('touch', 'hug', 'kiss', 'custom') NOT NULL,
      payload JSON DEFAULT NULL,
      status ENUM('sent', 'delivered', 'seen') DEFAULT 'sent',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_action_from (from_user_id),
      KEY idx_action_to (to_user_id),
      KEY idx_action_type (action_type),
      CONSTRAINT fk_action_from FOREIGN KEY (from_user_id) REFERENCES users(id) ON DELETE CASCADE,
      CONSTRAINT fk_action_to FOREIGN KEY (to_user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS games (
      id INT NOT NULL AUTO_INCREMENT,
      title VARCHAR(100) NOT NULL,
      content JSON DEFAULT NULL,
      is_free BOOLEAN DEFAULT FALSE,
      category VARCHAR(10) DEFAULT NULL,
      preview_img VARCHAR(255) DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_game_category (category),
      KEY idx_game_free (is_free)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS plans (
      id INT NOT NULL AUTO_INCREMENT,
      couple_id INT NOT NULL,
      to_user_id INT NOT NULL,
      title VARCHAR(200) NOT NULL,
      planned_date DATE DEFAULT NULL,
      is_completed BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_plan_couple (couple_id),
      KEY idx_plan_date (planned_date),
      CONSTRAINT fk_plan_couple FOREIGN KEY (couple_id) REFERENCES couples(id) ON DELETE CASCADE,
      CONSTRAINT fk_plan_user FOREIGN KEY (to_user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS love_notes (
      id INT NOT NULL AUTO_INCREMENT,
      couple_id INT NOT NULL,
      from_user_id INT NOT NULL,
      message TEXT NOT NULL,
      is_opened BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_note_couple (couple_id),
      KEY idx_note_opened (is_opened),
      CONSTRAINT fk_note_couple FOREIGN KEY (couple_id) REFERENCES couples(id) ON DELETE CASCADE,
      CONSTRAINT fk_note_user FOREIGN KEY (from_user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS music_sessions (
      id INT NOT NULL AUTO_INCREMENT,
      couple_id INT NOT NULL,
      initiator_id INT NOT NULL,
      status ENUM('idle', 'playing', 'paused') DEFAULT 'idle',
      current_song JSON DEFAULT NULL,
      \`current_time\` INT DEFAULT 0,
      last_sync_at TIMESTAMP NULL DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_music_couple (couple_id),
      KEY idx_music_status (status),
      CONSTRAINT fk_music_couple FOREIGN KEY (couple_id) REFERENCES couples(id) ON DELETE CASCADE,
      CONSTRAINT fk_music_initiator FOREIGN KEY (initiator_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `ALTER TABLE users ADD CONSTRAINT fk_user_partner FOREIGN KEY (partner_id) REFERENCES users(id) ON DELETE SET NULL`,
  ];

  for (const sql of statements) {
    await db.execute(sql);
  }
}

export async function down(): Promise<void> {
  const tables = [
    'music_sessions',
    'love_notes',
    'plans',
    'games',
    'partner_actions',
    'couples',
    'users',
  ];
  try {
    await db.execute('ALTER TABLE users DROP FOREIGN KEY fk_user_partner');
  } catch {
  }

  for (const table of tables) {
    await db.execute(`DROP TABLE IF EXISTS ${table}`);
  }
}

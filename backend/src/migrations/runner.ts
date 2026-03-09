// =============================================================================
// Migration Runner — Система миграций базы данных
// =============================================================================
// Зачем нужны миграции:
//   Представь: ты добавил поле accent_color в таблицу users. На твоем компьютере
//   можно просто удалить БД и пересоздать. Но в продакшне в таблице уже 10000
//   пользователей! Удалять нельзя. Миграция — это скрипт который:
//     1. Добавляет новое поле (ALTER TABLE)
//     2. Записывает себя в таблицу _migrations (чтобы не выполниться повторно)
//
// Как работает:
//   1. Читаем все файлы миграций из папки scripts/
//   2. Проверяем таблицу _migrations — какие уже выполнены
//   3. Выполняем только новые, по порядку
//
// Альтернативы:
//   - TypeORM migrations (мощнее, но привязывает к TypeORM)
//   - Knex migrations (хороший инструмент, но лишняя зависимость)
//   - dbmate, golang-migrate (отдельные утилиты, не на TS)
//   Наш вариант простой и понятный — идеально для обучения.
// =============================================================================

import path from 'path';
import fs from 'fs';
import db from '../config/database';

interface Migration {
  name: string;
  up: () => Promise<void>;
  down: () => Promise<void>;
}

async function getExecutedMigrations(): Promise<string[]> {
  try {
    const [rows] = await db.execute('SELECT name FROM _migrations ORDER BY id ASC');
    return (rows as Array<{ name: string }>).map((row) => row.name);
  } catch {
    // Таблица _migrations еще не существует (первый запуск без init.sql)
    await db.execute(`
      CREATE TABLE IF NOT EXISTS _migrations (
        id INT NOT NULL AUTO_INCREMENT,
        name VARCHAR(255) NOT NULL,
        executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uk_migration_name (name)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    return [];
  }
}

async function loadMigrations(): Promise<Migration[]> {
  const scriptsDir = path.join(__dirname, 'scripts');

  if (!fs.existsSync(scriptsDir)) {
    console.log('No migrations directory found');
    return [];
  }

  const files = fs.readdirSync(scriptsDir)
    .filter((f) => f.endsWith('.ts') || f.endsWith('.js'))
    .sort(); // Порядок по имени файла: 001_, 002_, 003_...

  const migrations: Migration[] = [];

  for (const file of files) {
    const migrationModule = await import(path.join(scriptsDir, file));
    migrations.push({
      name: path.parse(file).name,
      up: migrationModule.up,
      down: migrationModule.down,
    });
  }

  return migrations;
}

async function runMigrations(): Promise<void> {
  console.log('Running migrations...');

  const executed = await getExecutedMigrations();
  const allMigrations = await loadMigrations();

  const pending = allMigrations.filter((m) => !executed.includes(m.name));

  if (pending.length === 0) {
    console.log('No pending migrations');
    return;
  }

  console.log(`Found ${pending.length} pending migration(s)`);

  for (const migration of pending) {
    console.log(`  Executing: ${migration.name}...`);
    try {
      await migration.up();
      await db.execute('INSERT INTO _migrations (name) VALUES (?)', [migration.name]);
      console.log(`  Done: ${migration.name}`);
    } catch (error) {
      console.error(`  FAILED: ${migration.name}`, error);
      throw error;
    }
  }

  console.log('All migrations completed');
}

// Если запускаем как скрипт (npm run migrate)
if (require.main === module) {
  runMigrations()
    .then(() => {
      console.log('Migration runner finished');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Migration runner failed:', error);
      process.exit(1);
    });
}

export { runMigrations, getExecutedMigrations };

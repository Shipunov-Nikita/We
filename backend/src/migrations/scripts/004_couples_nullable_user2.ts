import db from '../../config/database';

// Миграция: делаем user2_id nullable для поддержки приглашений
export async function up(): Promise<void> {
  await db.execute(
    `ALTER TABLE couples MODIFY COLUMN user2_id INT NULL DEFAULT NULL`
  );
  await db.execute(
    `ALTER TABLE couples DROP FOREIGN KEY fk_couple_user2`
  );
  await db.execute(
    `ALTER TABLE couples ADD CONSTRAINT fk_couple_user2 FOREIGN KEY (user2_id) REFERENCES users(id) ON DELETE CASCADE`
  );
  console.log('  couples.user2_id теперь nullable');
}

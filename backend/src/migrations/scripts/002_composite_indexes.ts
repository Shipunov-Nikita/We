import db from '../../config/database';

export async function up(): Promise<void> {
  const indexes = [
    // Поиск непрочитанных действий для пользователя, отсортированных по дате
    `CREATE INDEX idx_action_to_status_date ON partner_actions (to_user_id, status, created_at)`,

    // История отправленных действий пользователя по дате
    `CREATE INDEX idx_action_from_date ON partner_actions (from_user_id, created_at)`,

    // Поиск активной пары для пользователя
    `CREATE INDEX idx_couple_user1_status ON couples (user1_id, status)`,
    `CREATE INDEX idx_couple_user2_status ON couples (user2_id, status)`,

    // Незавершённые планы пары, отсортированные по дате
    `CREATE INDEX idx_plan_couple_completed_date ON plans (couple_id, is_completed, planned_date)`,

    // Непрочитанные записки пары
    `CREATE INDEX idx_note_couple_opened ON love_notes (couple_id, is_opened, created_at)`,

    // Активная музыкальная сессия пары
    `CREATE INDEX idx_music_couple_status ON music_sessions (couple_id, status)`,
  ];

  for (const sql of indexes) {
    await db.execute(sql);
  }
}

export async function down(): Promise<void> {
  const drops = [
    `DROP INDEX idx_action_to_status_date ON partner_actions`,
    `DROP INDEX idx_action_from_date ON partner_actions`,
    `DROP INDEX idx_couple_user1_status ON couples`,
    `DROP INDEX idx_couple_user2_status ON couples`,
    `DROP INDEX idx_plan_couple_completed_date ON plans`,
    `DROP INDEX idx_note_couple_opened ON love_notes`,
    `DROP INDEX idx_music_couple_status ON music_sessions`,
  ];

  for (const sql of drops) {
    await db.execute(sql);
  }
}

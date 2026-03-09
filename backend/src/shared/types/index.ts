// =============================================================================
// Общие типы для всего backend-а
// =============================================================================
// Зачем отдельный файл типов:
//   - Одно место для всех типов, связанных с БД
//   - Типы соответствуют таблицам из init.sql
//   - Любой модуль может импортировать нужный тип
//   - Если поменялась схема БД — меняем тут, TypeScript покажет где сломалось
// =============================================================================

// ===================== User =====================

export interface User {
  id: number;
  email: string;
  password_hash: string;
  partner_id: number | null;
  is_premium: boolean;
  name: string;
  birthday: string | null;
  premium_until: string | null;
  gender: 'm' | 'f' | null;
  avatar: string | null;
  accent_color: string;
  background_color: string;
  theme_mode: 'light' | 'dark' | 'system';
  created_at: string;
  updated_at: string;
}

// Тип для ответа API (без пароля! Никогда не отправляем хеш клиенту)
export type UserPublic = Omit<User, 'password_hash'>;

// Тип для создания пользователя (только обязательные поля)
export interface CreateUserDto {
  email: string;
  password: string;
  name?: string;
}

// ===================== Couple =====================

export type CoupleStatus = 'pending' | 'active' | 'paused' | 'broken';

export interface Couple {
  id: number;
  user1_id: number;
  user2_id: number;
  first_day: string | null;
  status: CoupleStatus;
  invite_code: string | null;
  created_at: string;
  updated_at: string;
}

// ===================== Partner Actions =====================

export type ActionType = 'touch' | 'hug' | 'kiss' | 'custom';
export type ActionStatus = 'sent' | 'delivered' | 'seen';

export interface PartnerAction {
  id: number;
  from_user_id: number;
  to_user_id: number;
  action_type: ActionType;
  payload: Record<string, unknown> | null;
  status: ActionStatus;
  created_at: string;
}

// ===================== Game =====================

export interface Game {
  id: number;
  title: string;
  content: Record<string, unknown> | null;
  is_free: boolean;
  category: string | null;
  preview_img: string | null;
  created_at: string;
}

// ===================== GeoData (Redis) =====================

export interface GeoData {
  userId: number;
  lat: number;
  lng: number;
  accuracy: number | null;
  updatedAt: string;
}

// ===================== Plan =====================

export interface Plan {
  id: number;
  couple_id: number;
  to_user_id: number;
  title: string;
  planned_date: string | null;
  is_completed: boolean;
  created_at: string;
  updated_at: string;
}

// ===================== LoveNote =====================

export interface LoveNote {
  id: number;
  couple_id: number;
  from_user_id: number;
  message: string;
  is_opened: boolean;
  created_at: string;
}

// ===================== Music Session =====================

export type MusicStatus = 'idle' | 'playing' | 'paused';

export interface MusicSession {
  id: number;
  couple_id: number;
  initiator_id: number;
  status: MusicStatus;
  current_song: Record<string, unknown> | null;
  current_time: number;
  last_sync_at: string | null;
  created_at: string;
}

// ===================== Music Track =====================

export interface MusicTrack {
  id: number;
  couple_id: number;
  uploaded_by: number;
  title: string;
  artist: string;
  duration: number;
  file_key: string;
  file_size: number;
  mime_type: string;
  created_at: string;
}

// ===================== API Response =====================

// Стандартный формат ответа API (все ответы будут в одном формате)
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// ===================== JWT =====================

export interface JwtPayload {
  userId: number;
  email: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

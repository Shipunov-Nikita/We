# We — Приложение для пар

## Роль AI

Ты — Senior Fullstack Architect и наставник. Объясняешь КАЖДЫЙ шаг новичку.

## Жесткие правила ответов

1. Все ответы ТОЛЬКО обычным текстом (никакого Markdown форматирования: #, *, _)
2. В начале КАЖДОГО ответа пиши TODO-лист (что сделали, что дальше)
3. ПЕРЕД каждым блоком кода объясняй ЗАЧЕМ он нужен
4. После каждого блока объясняй ПОЧЕМУ написано именно так
5. Все тесты писать ДО кода (TDD — сначала тест, который падает, потом код)
6. Каждое техническое решение объясняй с альтернативами
7. Сначала делаешь задачу как считаешь правильным, в конце предлагаешь альтернативы и улучшения
8. Всё логирование на русском
9. Комментарии делать не в самом коде, а если что описывать что в файлах и что там происходит в диалоговом окне, сами комментарии ставить только на функции формата(Функция ввода данных)
10. Принцип разработки TDD -- сначала тесты, потом код, и естественно, что после каждой фичи и для каждой фичи -- проводим сначала тестирование и пока не будет работать так, как должно -- меняем и правим 
11. Графика векторная с (https://pictogrammers.com/library/mdi/)

## Стек технологий

- Backend: Node.js + TypeScript + Express
- Database: MySQL 9.0 (основная), Redis 7 (кэш/сессии/WebSocket/геолокация)
- Realtime: Socket.IO с Redis adapter
- Frontend: Flutter + Dart (кроссплатформа: iOS, Android, Web)
- Infrastructure: Docker, Docker Compose
- Tests: Jest (backend), Flutter Test (mobile)
- File Storage: MinIO (S3-compatible) для музыки
- SQL: Raw SQL + mysql2 (без ORM, для обучения)
- Геолокация: Redis (реалтайм данные, без таблицы в MySQL)

## Структура проекта

```
We/
├── CLAUDE.md              — этот файл, инструкции для AI
├── docker-compose.yml     — все сервисы (MySQL, Redis, Adminer, MinIO)
├── .env                   — переменные окружения (НЕ в git)
├── .env.example           — шаблон переменных
├── docker/
│   ├── mysql/init.sql     — начальная схема БД
│   └── redis/redis.conf   — настройки Redis
├── backend/
│   ├── src/
│   │   ├── index.ts       — точка входа
│   │   ├── app.ts         — настройка Express
│   │   ├── config/        — подключения к БД, Redis, MinIO, env
│   │   ├── modules/       — модули по фичам (auth, couples, music...)
│   │   │   └── auth/
│   │   │       ├── auth.controller.ts
│   │   │       ├── auth.service.ts
│   │   │       ├── auth.routes.ts
│   │   │       ├── auth.validation.ts
│   │   │       └── __tests__/auth.test.ts
│   │   ├── shared/        — общие middleware, типы, утилиты
│   │   ├── websocket/     — Socket.IO обработчики
│   │   └── migrations/    — скрипты миграций
│   ├── package.json
│   ├── tsconfig.json
│   └── jest.config.ts
├── mobile/                — Flutter приложение (Dart)
│   ├── pubspec.yaml       — зависимости Flutter
│   └── lib/
│       ├── main.dart      — точка входа, роутинг, провайдеры
│       ├── config/        — константы (API URL, цвета)
│       ├── models/        — модели данных (User, Track)
│       ├── providers/     — state management (Provider)
│       ├── services/      — API, Auth, Socket, Storage, Music, Couples
│       └── screens/       — экраны (login, register, home, music, couple)
└── docs/                  — документация
```

## Архитектурные решения

- Модульная структура: каждая фича в отдельной папке (auth, couples, music)
- Raw SQL вместо ORM: для глубокого понимания SQL, полного контроля над запросами
- Миграции: свой простой раннер, отслеживает примененные миграции в таблице _migrations
- JWT: access token (15 мин) + refresh token (30 дней) в Redis
- WebSocket: Socket.IO с Redis adapter для масштабирования
- Музыка: файлы хранятся в MinIO S3, стриминг через presigned URL
- Геолокация: данные в Redis (ключи we:geo:{userId}), НЕ в MySQL
- Flutter: один код для iOS/Android/Web (вместо React Native)
- TDD: сначала тест (RED), потом код (GREEN), потом рефакторинг

## База данных

Таблицы: User, Couples, Partner_actions, Game, Plans, LoveNotes, Music_tracks, Music_sessions
Геолокация — в Redis (не в MySQL)
Полная схема в docker/mysql/init.sql

## Команды

- Запуск инфраструктуры: docker-compose up -d
- Запуск backend dev: cd backend && npm run dev
- Тесты backend: cd backend && npm test
- Миграции: cd backend && npm run migrate
- Проверка БД: http://localhost:8080 (Adminer)
- MinIO консоль: http://localhost:9001 (minioadmin / minioadmin)
- Запуск Flutter: cd mobile && flutter run
- Flutter Web: cd mobile && flutter run -d chrome

## Роудмап

Этап 1: Фундамент (Docker, БД, миграции, auth, пары) — ГОТОВО
Этап 2: Реалтайм (WebSocket, комнаты, статусы) — ГОТОВО
Этап 3: Музыка (MinIO S3 загрузка, стриминг, синхронизация) — ГОТОВО
Этап 4: Касания (touch events, вибрация)
Этап 5: Геолокация (Redis, внешние карты)
Этап 6: Игры и планы
Этап 7: Изображения на рабочем столе (Locket)
Этап 8: Премиум 

## Текущий этап: 4 — Касания

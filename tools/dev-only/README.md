# Локальные dev-ресурсы (не production)

Каталог **не импортируется** сборкой Vite и не попадает в production-бандл.  
Предназначен для облачных агентов и локальной разработки: отладочная панель и исходники капибары.

## Структура

```
tools/dev-only/
  README.md                          — этот файл
  debug-panel/debug-panel.tsx        — полный исходник панели отладки
  capy-sources/                      — исходные GIF/PNG без пережатия
    capy-idle.gif
    capy-walk.gif
    capy-eat.gif
    capy-drink.gif
    capy-fence.png
  capy-export/export-capy-sprites.py — экспорт в WebP для игры (Pillow)
```

### Размеры файлов (байты)

| Файл | Размер |
|------|--------|
| `debug-panel/debug-panel.tsx` | 48 574 |
| `capy-sources/capy-idle.gif` | 204 777 |
| `capy-sources/capy-walk.gif` | 188 685 |
| `capy-sources/capy-eat.gif` | 194 629 |
| `capy-sources/capy-drink.gif` | 183 153 |
| `capy-sources/capy-fence.png` | 592 747 |
| `capy-export/export-capy-sprites.py` | ~11 000 |
| **Итого (без README)** | **~1,42 МБ** |

Обычный Git (без LFS): все файлы в пределах лимитов GitHub.

---

## Панель отладки (`debug-panel.tsx`)

### Назначение

Плавающий виджет с иконкой гаечного ключа на игровом поле. Работает **только** при `import.meta.env.DEV` (блок `if (!import.meta.env.PROD)` в конце файла). В production-сборку не включается.

### Зависимости (клиент)

| Модуль | Назначение |
|--------|------------|
| `@/lib/api` | `debugAddXP`, `debugAddApples`, `debugEconomyV2Energy`, `debugEconomyV2Roots`, `debugEconomyV2Excess`, `debugEconomyV3Roots`, `debugEconomyV3EnergyOrigin` |
| `@/lib/economyV2DebugBridge` | Снимок экономики, soft-apply без перезагрузки |
| `@/lib/economyV2DebugInputs`, `@/lib/excessEconomyDerive`, `@/lib/metelkaDebugRewardPreview` | Поля ввода и прогноз Метёлки |
| `@/lib/metelkaFinancialLive` | Живые финансовые часы избытка |
| `@/lib/isoGridDebug`, `@/lib/isoActiveZoneDebug` | Тогглы «Сетка» / «Активная зона» |
| `@/lib/debugPanelChrome` | Открытие/закрытие, блокировка при конфликте UI |
| `@/lib/persistedEconomyClocks` | Сброс локальных часов перед wipe аккаунта |
| `@/assets/hud-wrench.webp` | Иконка кнопки |
| `bank.css` | Стили `[data-debug-panel-*]` (уже в репозитории) |

Связанные оверлеи (в репозитории, не в этом каталоге):

- `IsoGridOverlay.tsx` — сетка поля
- `MountainDebugOverlay.tsx` — диагностика горы (если включена в других local-файлах)
- `EconomyV2EnergyDebugControls.tsx` — встроенные v2-контролы с `data-debug-panel="economy-v2"`

### Функции UI (по секциям)

1. **Поле и сетка** — чекбоксы «Сетка», «Активная зона» (+ счётчики активных/неактивных ячеек).
2. **Экономика v2** (если v3 выключен на сервере):
   - **Банк** — добавить секунды энергии, сброс банка → `POST /api/game/debug/economy-v2/energy`
   - **Секции** — добавить готовые секции, сброс → `POST /api/game/debug/economy-v2/roots`
3. **Избыток** (v2/v3):
   - Добавление пресета (+1ч…+5ч), прогноз награды Метёлки, финансовое время, сброс → `POST /api/game/debug/economy-v2/excess`
4. **Запасы и награды** (v2):
   - +опыт → `POST /api/game/debug/add-xp`
   - +мм дереву → `POST /api/game/debug/add-mm`
   - +яблок → `POST /api/game/debug/add-apples`
5. **Экономика v3** (если `snap.v3.enabled`):
   - Заполнить ячейки → `debugEconomyV3Roots` `fillToCapacity`
   - Раскрываемые блоки water/sun/fertilizer (корни, origin, farmK)
   - **Управление энергией** — `addFreeEnergy` / `addBackedEnergy` → `POST /api/game/debug/economy-v3/energy-origin`
   - Дублирует блок «Запасы и награды» под v3
6. **Сервисные действия**:
   - Увеличить день визита → `POST /api/game/debug/add-streak-day`
   - Сброс роста → `POST /api/game/debug/reset-growth`
   - Пропустить обучение → `POST /api/game/debug/reset-tutorial`
   - Сброс аккаунта → `DELETE /api/game/reset-progress`
   - Удалить аккаунт → `DELETE /api/game/debug/reset-all` + `POST /api/auth/logout`

### Серверные debug-маршруты

Регистрируются в `artifacts/api-server/src/routes/index.ts` только если `areDebugRoutesEnabled()`:

| Условие | Поведение |
|---------|-----------|
| `NODE_ENV=production` | Маршруты **выключены** всегда |
| `ENABLE_DEBUG_ROUTES=false` | Выключены в dev/test |
| Иначе в dev/test | **Включены** |

| Метод | Путь | Файл регистрации |
|-------|------|------------------|
| POST | `/api/game/debug/add-xp` | `debug-resources.ts` |
| POST | `/api/game/debug/add-mm` | `debug-resources.ts` |
| POST | `/api/game/debug/add-apples` | `debug-resources.ts` |
| POST | `/api/game/debug/add-sessions` | `debug-sessions.ts` |
| POST | `/api/game/debug/add-streak-day` | `debug-streak.ts` |
| POST | `/api/game/debug/reset-growth` | `debug-reset.ts` |
| POST | `/api/game/debug/reset-tutorial` | `debug-reset.ts` |
| DELETE | `/api/game/reset-progress` | `debug-reset-progress.ts` |
| DELETE | `/api/game/debug/reset-all` | `debug-delete-account.ts` |
| GET | `/api/game/debug/economy-v2-preview` | `debug-economy-v2-preview.ts` |
| GET/POST | `/api/game/debug/economy-v2/energy` | `debug-economy-v2-energy.ts` |
| POST | `/api/game/debug/economy-v2/roots` | `debug-economy-v2-roots.ts` |
| POST | `/api/game/debug/economy-v2/excess` | `debug-economy-v2-excess.ts` |
| POST | `/api/game/debug/economy-v3/roots` | `debug-economy-v3-roots.ts` (нужен `ENABLE_ECONOMY_V3_ROOTS`) |
| POST | `/api/game/debug/economy-v3/energy-origin` | `debug-economy-v3-energy-origin.ts` |

Все маршруты требуют авторизованную сессию (`requireAuth`).

### Порядок подключения панели (локально / облако)

1. Скопировать `tools/dev-only/debug-panel/debug-panel.tsx` →  
   `artifacts/bank-game/src/local/debug-panel.tsx`  
   (каталог `src/local/` в `.gitignore` — в GitHub не коммитить).
2. Убедиться, что в `App.tsx` есть строка (уже в `main` / `feature/capy-v0.5`):
   ```ts
   import.meta.glob("/src/local/*.tsx", { eager: true });
   ```
3. Запустить API с включёнными debug-маршрутами: `NODE_ENV=development`, **не** ставить `ENABLE_DEBUG_ROUTES=false`.
4. Запустить клиент: `pnpm --filter @workspace/bank-game dev` — панель монтируется только в dev.
5. Для v3-контролов на сервере включить флаги economy v3 roots (см. `.env.example` api-server).
6. **Не** добавлять импорт панели в production entry и **не** убирать guard `import.meta.env.PROD` из `debug-panel.tsx`.

---

## Исходники капибары и WebP

### Соответствие источник → игровые файлы

| Источник (`capy-sources/`) | UID (исторический) | Клип | WebP в игре (`artifacts/bank-game/src/assets/capy/`) |
|----------------------------|-------------------|------|--------------------------------------------------------|
| `capy-idle.gif` | `1600d09a` | idle | `idle-0.webp` … `idle-3.webp` |
| `capy-walk.gif` | `ae11a81c` | walk | `walk-0.webp` … `walk-3.webp` |
| `capy-eat.gif` | `2ba063e8` | eat | `eat-0.webp` … `eat-3.webp` |
| `capy-drink.gif` | `68ee1ae6` | drink | `drink-0.webp` … `drink-3.webp` |
| `capy-fence.png` | `112db8dd` | забор | `fence.webp` |

Импорт в рантайме: `artifacts/bank-game/src/lib/capyArt.ts` (только WebP).

### Порядок экспорта

1. Установить Python 3 + Pillow: `pip install pillow`
2. Из корня репозитория (ветка с игрой, например `feature/capy-v0.5`):
   ```bash
   python tools/dev-only/capy-export/export-capy-sprites.py
   ```
3. Переменные окружения (опционально):
   - `CAPY_SOURCES_DIR` — каталог GIF/PNG (по умолчанию `tools/dev-only/capy-sources`)
   - `CAPY_WEBP_OUT` — выход (по умолчанию `artifacts/bank-game/src/assets/capy`)
4. Скрипт для каждого GIF: декомпозиция кадров, despill, обрезка по альфе, нормализация к референсному span walk (410 px), запись 4 кадров `{clip}-{0..3}.webp`, quality 90.
5. Для забора: обрезка, детекция камня, `fence.webp` + метаданные в `capy-export/capy-asset-manifest.json`.
6. Проверка: `pnpm --filter @workspace/bank-game exec vitest run src/lib/capyEnclosure.test.ts` и `pnpm --filter @workspace/bank-game run build`.

Дубликат скрипта в игре: `artifacts/bank-game/scripts/export-capy-sprites.py` на ветке `feature/capy-v0.5` (может содержать старые абсолютные пути Windows; для облака использовать **эту** копию в `tools/dev-only/capy-export/`).

---

## Инструкция для Cursor Cloud Agent

1. Клонировать репозиторий; для кода капибары — ветка **`feature/capy-v0.5`**; для dev-ресурсов — **`dev/capy-resources`** (или `git checkout dev/capy-resources -- tools/dev-only` поверх рабочей ветки).
2. `pnpm install` в корне.
3. Скопировать панель в `src/local/` по инструкции выше (по желанию).
4. Секреты: `artifacts/api-server/.env` создать локально, **не коммитить** (см. `!.env.example`).
5. Регенерация WebP: скрипт из `tools/dev-only/capy-export/`, исходники уже в `capy-sources/`.
6. Не включать debug в production: не менять `NODE_ENV=production` на сервере с `ENABLE_DEBUG_ROUTES=true`.
7. Capy preview в dev: `?capyField=1` на ветке `feature/capy-v0.5` (не на `main`).

---

## Безопасность

В этом каталоге **нет** `.env`, токенов и паролей. GIF/PNG/WebP — только графика.  
Перед публикацией при обновлении файлов повторяйте проверку на секреты.
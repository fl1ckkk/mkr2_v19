# Модуль 2 · Варіант 19 «Майстерня творчості» — React + Angular

Два самостійні SPA-клієнти однієї інформаційної системи бронювання творчих занять, що працюють з одним процесом навчального API (Starter_API, варіант 19).

| Модель API | Назва в інтерфейсі | Одиниця quantity |
|---|---|---|
| Category | Вид творчості (Кераміка, Малювання, Текстиль) | — |
| Resource | Творче заняття | — |
| Request | Бронювання заняття | місце учасника |

Предметні поля `Resource.details`: `startsAt` (DateTime, ISO 8601, API нормалізує до UTC) і `difficulty` (enum `Beginner | Intermediate | Advanced`, у UI — «Початковий / Середній / Просунутий»).

Предметний запит варіанта (обидва клієнти, кнопка на «Огляді»): заняття виду творчості обраної складності в діапазоні UTC-дат із місцями для N осіб, за часом — `categoryId, field=difficulty, value, dateFrom, dateTo, minAvailable=N, sort=dateAsc`.

## Структура

```
api/              Starter_API (без змін): server.mjs, CONTRACT.md — контракт, який використовують клієнти
react-client/     Vite + React 19 + TypeScript strict + React Router (Data Mode) + Redux Toolkit / RTK Query
angular-client/   Angular 22 standalone + Signals + RxJS + typed Reactive Forms + HttpClient
docs/             CHECKLIST (C01–C18 і 6+6 перевірок), DECISIONS, AI_USE, KNOWN_LIMITATIONS
```

## Версії (фактичні, з lock-файлів)

| Компонент | Версія |
|---|---|
| ОС / Node.js / npm | Windows 11 64-bit, Node.js 24.16.0, npm 11.13.0 (Angular CLI 22 допускає `^22.22.3 \|\| ^24.15.0`) |
| React / React DOM | 19.3.1 |
| React Router | 8.5.3 (`createBrowserRouter`, `RouterProvider`) |
| Redux Toolkit / React Redux | 2.15.0 / 9.3.1 |
| Vite / Vitest | 8.4.0 / 5.1.2 |
| Angular (core, router, forms, common) / Angular CLI | 22.3.0 / 22.3.0 |
| RxJS | 7.8.2 |
| TypeScript | 6.0.3 (обидва клієнти) |
| Браузер | Opera GX 140.0.6074.48 (Chromium 157) — ручна перевірка; Chrome 153 — автоматизований протокол C01–C18 |

## Запуск: три процеси

Відкрийте три термінали.

**1. API** (варіант 19, порт 4000):
```sh
cd api
node server.mjs --variant 19 --port 4000
```
Перевірка: http://127.0.0.1:4000/api/meta — має показати `"variant":19`, `"title":"Майстерня творчості"`.

**2. React** (http://127.0.0.1:5173):
```sh
cd react-client
npm ci
npm run dev
```

**3. Angular** (http://127.0.0.1:4200):
```sh
cd angular-client
npm ci
npm start
```

`npm ci` встановлює точні версії з `package-lock.json`. Пакети для API встановлювати не потрібно.

> Windows: якщо `npm run dev` пише «заблокирована групповой политикой», проєкт лежить на диску/в папці, де політика забороняє запуск нативних модулів Vite (`rolldown`, `lightningcss`). Перенесіть проєкт у профіль користувача (наприклад `C:\Users\<ім’я>\mkr2`) і повторіть `npm ci`.

### Базова адреса API (одне місце в кожному клієнті)

- React: змінна `VITE_API_BASE_URL`; приклад — `react-client/.env.example` (скопіюйте в `.env.local`, якщо порт інший). Типово `http://127.0.0.1:4000/api` (`src/shared/config.ts`).
- Angular: `angular-client/src/environments/environment.ts` (`apiBaseUrl`), приклад — `environment.example.ts`; значення надходить у DI через токен `API_BASE_URL`.

Секретів, паролів і токенів немає. CORS сервера дозволяє лише `http://localhost:*` та `http://127.0.0.1:*`.

## Дані та reset

- Дані API зберігаються **у пам’яті процесу API**. Перезавантаження сторінки клієнта їх не очищує; обидва клієнти бачать ті самі зміни після повторного читання (push-оновлень між клієнтами немає — у C02 Angular бачить бронювання з React після F5).
- Після зупинки й нового запуску API відновлюється seed: 3 категорії, 24 заняття, 8 заявок.
- Явний reset без перезапуску: перемкніть «Демо-роль» на `editor` і натисніть «Скинути дані API до seed» на сторінці «Огляд», або
  ```sh
  curl -X POST -H "X-Demo-Role: editor" -H "Content-Type: application/json" -d "{}" http://127.0.0.1:4000/api/_demo/reset
  ```
- **Демо-роль** (перемикач угорі): `viewer` / `editor`. Вона лише додає заголовок `X-Demo-Role: editor` і ховає/показує редактор. Це навчальна імітація, яку легко підробити; guard у клієнті — не механізм безпеки, справжню перевірку виконує сервер (403).

## Автоматизовані перевірки та build

| Клієнт | Перевірки | Production build |
|---|---|---|
| React | `npm test` (Vitest + React Testing Library, jsdom; HTTP — керований mock `fetch`) — 17 тестів у 6 групах R-T01…R-T06 | `npm run build` (tsc -b + vite build) → `dist/` |
| Angular | `npm test` (`ng test`, Vitest + TestBed + HttpTestingController) — 16 тестів у 7 файлах A-T01…A-T06 + регресійний | `npm run build` → `dist/angular-client/` |

Перевірки не потребують запущеного API. Готові тести `api/test_api.mjs` перевіряють лише навчальний сервер і до 6+6 не зараховуються.

Lazy-loading підтверджується результатом build:
- React: окремий chunk `dist/assets/AdminPages-*.js` (≈ 11,7 kB) — редактор (`React.lazy` усередині `RequireEditor`).
- Angular: `Lazy chunk files … admin-routes` (≈ 19,4 kB) — `loadChildren` + `canMatch`.

## Маршрути (однакові в обох клієнтах)

| Маршрут | Екран |
|---|---|
| `/` | Огляд: підсумки `/summary`, предметний запит, «Обране», останні бронювання, reset |
| `/catalog?q&categoryId&difficulty&seats&minPrice&maxPrice&dateFrom&dateTo&sort&page` | Каталог: пошук, фільтри, сортування, пагінація — усе в URL |
| `/catalog/:resourceId` | Деталі заняття, обране, архівування (editor) |
| `/catalog/:resourceId/book` | Майстер бронювання: введення → підтвердження → надсилання → результат |
| `/requests?status&page` | Бронювання (Active / Cancelled), контрольоване скасування |
| `/requests/:requestId` | Деталі бронювання: зафіксована ціна, сума, статус, зв’язок із заняттям |
| `/admin/resources/new` | Створення заняття (lazy, лише editor, CanDeactivate) |
| `/admin/resources/:resourceId/edit` | Редагування з `expectedVersion` і обробкою 409 |
| `*` | 404 з поверненням до каталогу |

Детальніше: `docs/CHECKLIST.md` (результати C01–C18 і перевірок), `docs/DECISIONS.md`, `docs/AI_USE.md`, `docs/KNOWN_LIMITATIONS.md`.

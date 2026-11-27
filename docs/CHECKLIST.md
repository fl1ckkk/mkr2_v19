# Чеклист перевірки · Модуль 2 · Варіант 19 «Майстерня творчості»

ПІБ: Каменщик Станіслав Геннадійович  Група: АІ-244  Варіант: 19
Версії: React 19.3.1 · React Router 8.5.3 · RTK 2.15.0 · Angular 22.3.0 · TypeScript 6.0.3 · API Starter_API 1.0 (variant 19)
Дата запуску перевірок: 27.11.2026. Середовище: Windows 11, Node.js 24.16.0, npm 11.13.0; ручна перевірка — Opera GX 140.0.6074.48 (Chromium 157); автоматизований протокол C01–C18 — Chrome 153 (Playwright), timezone Europe/Kyiv, 1280×900 та 360×800.

## А. Власні автоматизовані перевірки

### React — `cd react-client && npm test` → **17 passed (17)**, 6 файлів

| ID | Сценарій | Файл | Очікувано / фактично |
|---|---|---|---|
| R-T01 | Чисте обчислення суми, selector добірки, теги, startsAt — на межах | src/shared/domain.test.ts | 4×15900=63600, 0 грн, межі 1..10000; selectSelectedCount; «Web»/« web » — дубль / PASS |
| R-T02 | Переходи useReducer майстра бронювання | src/features/requests/bookingWizard.test.ts | input→review→submitting→success; подвійний SUBMIT ігнорується; ключ зберігається лише для невизначеної відповіді / PASS |
| R-T03 | Інвалідація кешу після успішної mutation | src/test/cache.test.tsx | POST /requests → detail 5→1 і summary 205→201 без ручного оновлення / PASS |
| R-T04 | Помилка форми та збереження введення | src/test/editorForm.test.tsx | 6 тегів + дубль без HTTP; 409 VERSION_CONFLICT і серверне поле details.startsAt — введення на місці / PASS |
| R-T05 | Маршрут із параметром і query parameters | src/test/routing.test.tsx | URL → field=difficulty&value=Advanced…; page=abc відхилено; 404 URL / 404 id / 500 з повтором / PASS |
| R-T06 | Швидкий пошук і старий повільний результат | src/test/race.test.tsx | повільна «Гли» не підміняє «Глина»; debounce дає один GET / PASS |

Повний список тестів:
- src/test/editorForm.test.tsx > R-T04 редактор заняття: помилки не стирають введення > локальні межі: 6 тегів і дубль відхиляються без HTTP; значення залишаються
- src/test/editorForm.test.tsx > R-T04 редактор заняття: помилки не стирають введення > 409 VERSION_CONFLICT: показано конфлікт, чернетка й теги на місці, далі — свідоме узгодження
- src/test/editorForm.test.tsx > R-T04 редактор заняття: помилки не стирають введення > серверна помилка поля прив’язується до control
- src/test/race.test.tsx > R-T06 гонка пошукових запитів > повільна відповідь на «Гли» не підміняє актуальний результат «Глина»
- src/test/race.test.tsx > R-T06 гонка пошукових запитів > debounce: швидке введення в межах паузи дає один HTTP-запит
- src/test/cache.test.tsx > R-T03 RTK Query invalidation після бронювання > після POST /requests перечитуються Resource і summary, available 5 → 1
- src/test/routing.test.tsx > R-T05 маршрути: query parameters, :resourceId, 404 і 500 > фільтри з URL потрапляють у запит до API; некоректне page відхилено
- src/test/routing.test.tsx > R-T05 маршрути: query parameters, :resourceId, 404 і 500 > невідомий маршрут, невідомий id і тимчасова 500 — три різні стани
- src/shared/domain.test.ts > R-T01 сума в копійках і selector добірки > рахує quantity × priceMinor у цілих копійках, включно з нульовою ціною та межами
- src/shared/domain.test.ts > R-T01 сума в копійках і selector добірки > перетворює гривні з форми в копійки без похибки float
- src/shared/domain.test.ts > R-T01 сума в копійках і selector добірки > selector кількості змінюється після toggle і не дублює ID
- src/shared/domain.test.ts > R-T01 сума в копійках і selector добірки > теги: порожній, шостий і пара «Web»/« web » відхиляються
- src/shared/domain.test.ts > R-T01 сума в копійках і selector добірки > startsAt: локальний час Europe/Kyiv → ISO з offset і назад без зсуву
- src/features/requests/bookingWizard.test.ts > R-T02 майстер бронювання (useReducer) > input → review → submitting → success; повторний SUBMIT під час pending ігнорується
- src/features/requests/bookingWizard.test.ts > R-T02 майстер бронювання (useReducer) > REVIEW не пропускає кількість понад залишок і нецілі значення
- src/features/requests/bookingWizard.test.ts > R-T02 майстер бронювання (useReducer) > невизначена відповідь зберігає ключ для повтору; визначена 409 — звільняє, введення лишається
- src/features/requests/bookingWizard.test.ts > R-T02 майстер бронювання (useReducer) > зміна payload після невизначеної відповіді скидає ключ (новий намір)

### Angular — `cd angular-client && npm test` → **16 passed (16)**, 7 файлів

| ID | Сценарій | Файл | Очікувано / фактично |
|---|---|---|---|
| A-T01 | Власні validators: валідний, невалідний, граничний ввід | src/app/features/admin/resource-form.spec.ts | difficulty enum; ціна 0 / 1 000 000,00 / 1 000 000,01; FormArray тегів; getRawValue→DTO без id/version / PASS |
| A-T02 | computed після зміни вихідного стану | src/app/core/selection.service.spec.ts | count після незмінного оновлення; estimate 15900→63600→null у шаблоні «—» / PASS |
| A-T03 | HttpClient success і контракт запиту | src/app/core/api.service.spec.ts | params предметного запиту, Idempotency-Key, X-Demo-Role лише editor, expectedVersion / PASS |
| A-T04 | HTTP error і відновлення потоку | src/app/features/catalog/catalog.component.spec.ts | 500 → панель помилки, не порожній список; наступний фільтр працює; switchMap скасовує старий запит (cancelled=true) / PASS |
| A-T05 | Подія дочірнього компонента → стан батька | src/app/shared/resource-card.component.spec.ts | output toggleSelected → SelectionService; input не мутується; track r.id після перестановки / PASS |
| A-T06 | Guard / resolver у реальній навігації | src/app/features/admin/admin.guards.spec.ts | viewer → /catalog?denied=editor; CanDeactivate лише для dirty; resolver 404 → { error } / PASS |
| (+) | Регресія дефекту ng-content у StatusPanel | src/app/shared/status-panel.component.spec.ts | проєктований вміст видно в error та info / PASS |

Повний список тестів:
- src/app/features/catalog/catalog.component.spec.ts > A-T04 каталог: помилка 500 не стає порожнім списком, потік живий > 500 → панель помилки; новий запит після зміни фільтра працює; retry теж
- src/app/features/catalog/catalog.component.spec.ts > A-T04 каталог: помилка 500 не стає порожнім списком, потік живий > гонка: новий запит скасовує старий (switchMap), старий результат не з’являється
- src/app/core/selection.service.spec.ts > A-T02 computed: лічильник добірки і попередня вартість бронювання > count перераховується після незмінного оновлення масиву ID
- src/app/core/selection.service.spec.ts > A-T02 computed: лічильник добірки і попередня вартість бронювання > estimate = quantity × priceMinor; зміна quantity не створює окремої копії total
- src/app/features/admin/admin.guards.spec.ts > A-T06 demo role guard, CanDeactivate і resolver > viewer → redirect на /catalog?denied=editor; editor відкриває редактор
- src/app/features/admin/admin.guards.spec.ts > A-T06 demo role guard, CanDeactivate і resolver > CanDeactivate питає лише за незбережених змін і пропускає після save
- src/app/features/admin/admin.guards.spec.ts > A-T06 demo role guard, CanDeactivate і resolver > resolver: невідомий ID завершується контрольованим { error } зі статусом 404
- src/app/shared/resource-card.component.spec.ts > A-T05 ResourceCard output → стан батька > клік «До обраного» емітить ID; батько оновлює добірку; картка не мутує input
- src/app/core/api.service.spec.ts > A-T03 ApiService: контракт HTTP-запитів > GET /resources серіалізує предметний запит варіанта 19 і повертає типізований DTO
- src/app/core/api.service.spec.ts > A-T03 ApiService: контракт HTTP-запитів > POST /requests: JSON body, Idempotency-Key; interceptor додає X-Demo-Role лише для editor
- src/app/core/api.service.spec.ts > A-T03 ApiService: контракт HTTP-запитів > PATCH передає expectedVersion; помилка 409 нормалізується interceptor-ом у AppError, а не в порожній успіх
- src/app/shared/status-panel.component.spec.ts > StatusPanel: проєктований вміст у кожному стані > кнопка батька видна і в error, і в info; retry емітить подію
- src/app/features/admin/resource-form.spec.ts > A-T01 validators редактора творчого заняття > difficulty приймає лише enum варіанта
- src/app/features/admin/resource-form.spec.ts > A-T01 validators редактора творчого заняття > ціна: 0 і 2 знаки — валідні; від’ємна, 3 знаки і понад межу — ні
- src/app/features/admin/resource-form.spec.ts > A-T01 validators редактора творчого заняття > FormArray тегів: порожній, 25 символів, «Web»/« web » і шостий тег відхиляються; reset не губить теги
- src/app/features/admin/resource-form.spec.ts > A-T01 validators редактора творчого заняття > getRawValue → DTO: гривні в копійки, без службових id/version, теги після trim

## Б. 18 спільних ручних сценаріїв

Сценарії виконано в Chrome проти живого API (variant 19) скриптом-протоколом (`docs/manual-run/scenarios.py`) + візуальна перевірка знімків. Перед кожним клієнтом — `POST /_demo/reset`. Числа — фактичні значення прогону.

| ID | Назва | React | Angular | Доказ / зауваження |
|---|---|---|---|---|
| C01 | Відтворюваний старт | PASS | PASS | Чиста копія без node_modules/dist: npm ci (React 110 пакетів, Angular 300) → npm test (17/17 і 16/16) → npm run build; API: node server.mjs --variant 19 --port 4000 |
| C02 | Спільні дані | PASS | PASS | res-04 «Творче заняття: Кераміка 04», 159,00 грн, available=10 збігаються з GET /api/resources/res-04. Крос-клієнт: бронювання 3 місць res-08 у React → Angular без F5 показує 8 (push немає), після F5 — 5 = API |
| C03 | URL і навігація | PASS | PASS | F5=True, Back=True, Forward=True, невідомий URL 404=True, невідомий id 404=True |
| C04 | Фільтри і сторінки | PASS | PASS | page=2 читається з URL; зміна категорії скидає page (True); предметний запит V19: 6 = API 6; порожній результат пояснено (True) |
| C05 | Гонка запитів | PASS | PASS | «Кер» затримано на 2,5 с, «Текстиль 0» — швидкий; на екрані 3 результатів «Текстиль 0» (API 3), старий результат не підмінив |
| C06 | Помилка і відновлення | PASS | PASS | GET …&fail=500 → панель «Не вдалося завантажити каталог (HTTP 500, DEMO_FAILURE)», не порожній список; «Повторити читання» без збою → список (True) |
| C07 | Створення ресурсу | PASS | PASS | створено res-25: 250,50 грн, 8 місць, складність Intermediate, 2 теги; detail відкрито, знайдено в каталозі (True) |
| C08 | Межі форми | PASS | PASS | ціна -1, 6 тегів, «Web»/« web », відсутня складність відхилені біля полів [True, True, True, True]; введення збережено (True); фокус на #r-cat |
| C09 | Конфлікт редагування | PASS | PASS | вкладка 1 зберегла; вкладка 2 отримала 409 VERSION_CONFLICT, текст «вкладка 2» залишився (True); свідоме «Залишити мої зміни» → збережено (True) |
| C10 | Успішна заявка | PASS | PASS | res-05 available 5 → 1; req-000009: 4 × 19400 = 77600 коп. (попередня 776,00 грн), unitPriceMinor зафіксовано |
| C11 | Недостатній залишок | PASS | PASS | між перевіркою і підтвердженням інший клієнт забрав місце → 409 INSUFFICIENT_AVAILABILITY, успіх не показано, available=0 (не від’ємний), введення збережено |
| C12 | Повтор створення | PASS | PASS | той самий ключ+payload: 201 → 200 з тим самим req-000011 (Idempotency-Replayed: true); інший payload → 409 IDEMPOTENCY_CONFLICT; у UI під час pending кнопка «Надсилання…» disabled, повторних POST: 0 |
| C13 | Повтор скасування | PASS | PASS | req-000009: available 0 → 4 після першого скасування; повторне POST …/cancel → 200 Cancelled, available лишився 4; заявка в історії Cancelled (True) |
| C14 | Архівування | PASS | PASS | з Active-заявкою → «Архівування заборонене» (409 ACTIVE_REQUESTS); після скасування 1 заявок архівовано; кнопка бронювання disabled; POST на архівний → HTTP 409 RESOURCE_ARCHIVED |
| C15 | Узгоджений стан | PASS | PASS | SPA-навігація без F5: dashboard availableUnits 208 → 206 (API 206); нова заявка в «Останніх бронюваннях» |
| C16 | Доступність і розміри | PASS | PASS | поля без label: 0; видимий focus (outline solid); Enter на картці → detail (True); ширина документа при 360 px: {'/catalog': 360, '/requests': 360, '/catalog/res-04/book': 360} (таблиця прокручується в .table-wrap) |
| C17 | Guards і життєвий цикл | PASS | PASS | viewer → redirect на каталог із поясненням; lazy-chunk при першому відкритті редактора: ['AdminPages.tsx', 'ResourceEditor.tsx', 'TagsEditor.tsx']; незбережена форма → діалог, «Залишитися» зберігає введення; після save вихід не блокується |
| C18 | Семантика даних | PASS | PASS | DateOnly — N/A (у варіанті 19 немає DateOnly; є DateTime startsAt). Введено 18:30 Europe/Kyiv → API 2026-12-10T16:30:00.000Z, у UI 18:30 і 16:30 UTC; фільтр dateFrom=dateTo=2026-12-10 знаходить запис; createdAt у UTC (Z); нульова ціна «Безкоштовно»; totalMinor = quantity × unitPriceMinor для всіх заявок (True) |

Додатково: необроблених JS-помилок у консолі під час прогону — 0 (React і Angular).

### Дефекти, знайдені під час ручної перевірки та виправлені
1. **Angular C09/C14** — у `StatusPanelComponent` `<ng-content>` стояв у кількох гілках `@switch`; Angular проєктує вміст в одне місце, тому кнопки узгодження конфлікту та пояснення архівування не з’являлися в панелі помилки. Виправлено: один слот поза умовами. Регресійний тест `status-panel.component.spec.ts`.
2. **React C17** — `route.lazy` завантажував chunk редактора навіть для viewer за прямим URL (lazy-маршрути розв’язуються до рендеру `RequireEditor`). Замінено на `React.lazy` + `Suspense` усередині захищеного `Outlet`; тепер chunk запитується лише для editor.
3. **React R-T04 (нестабільний тест)** — `TagsEditor` фокусував новий тег через `requestAnimationFrame`; відкладений фокус іноді переносив введення в інше поле. Замінено на `useEffect` після commit; 10/10 стабільних прогонів.
4. **Angular C08** — при 6 тегах показувалась лише помилка кількості, не дубль. Validator тепер повертає обидві помилки.
5. **Angular 404** — `withComponentInputBinding` передавав `undefined` у `input` з типовим значенням; додано `transform`.

## В. Організаційна самоперевірка
- [x] Номер і предметна область: варіант 19 «Майстерня творчості» в обох клієнтах; API повертає `variant: 19`, поля startsAt / difficulty.
- [x] Обидва клієнти встановлюються (`npm ci`), запускаються та збираються за README (C01 на чистій копії).
- [x] package.json і package-lock.json для кожного клієнта; конфігурація без секретів (`.env.example`, `environment.example.ts`).
- [x] 6+6 власних автоматизованих перевірок (фактично 17 + 16), C01–C18 для обох клієнтів.
- [x] X-Demo-Role описано як навчальну імітацію, не авторизацію.
- [x] До ZIP не входять node_modules, dist, .angular, секрети, реальні персональні дані.
- [ ] Перечитати й доповнити декларацію ШІ (docs/AI_USE.md, розділ 9 звіту).

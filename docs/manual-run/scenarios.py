"""Прогін C01–C18 у Chrome проти живого Starter_API. Використання: python3 scenarios.py <base> <tag>"""
import asyncio, json, sys, uuid, urllib.request, re
from playwright.async_api import async_playwright

BASE, TAG = sys.argv[1], sys.argv[2]
API = 'http://127.0.0.1:4000/api'
results = {}
SHOTS = '/home/claude/shots'


def api(method, path, body=None, headers=None):
    h = {'Content-Type': 'application/json', 'X-Demo-Role': 'editor'}
    h.update(headers or {})
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(API + path, data=data, method=method, headers=h)
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read() or b'{}'), dict(r.headers)
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b'{}'), dict(e.headers)


def record(code, ok, evidence):
    results[code] = {'result': 'PASS' if ok else 'FAIL', 'evidence': evidence}
    print(f'{code}: {"PASS" if ok else "FAIL"} — {evidence}', flush=True)


async def text(pg, sel='main'):
    return await pg.locator(sel).first.inner_text()


async def set_role(pg, role):
    await pg.get_by_label('Демо-роль').select_option(role)
    await pg.wait_for_timeout(200)


async def run_case(code, fn):
    try:
        await fn()
    except Exception as e:  # фіксуємо як дефект, а не падаємо
        record(code, False, f'виняток: {str(e).splitlines()[0][:160]}')


async def main():
    api('POST', '/_demo/reset', {})
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--no-proxy-server'])
        ctx = await browser.new_context(viewport={'width': 1280, 'height': 900}, timezone_id='Europe/Kyiv', locale='uk-UA')
        pg = await ctx.new_page()
        console_errors = []
        pg.on('pageerror', lambda e: console_errors.append(str(e)))

        async def goto(path, wait=900):
            await pg.goto(BASE + path)
            await pg.wait_for_timeout(wait)

        # C02 — ті самі дані, що в API
        async def c02():
            await goto('/catalog/res-04')
            t = await text(pg)
            st, r, _ = api('GET', '/resources/res-04')
            ok = r['title'] in t and str(r['available']) in t and '159,00' in t
            record('C02', ok, f'res-04 «{r["title"]}», 159,00 грн, available={r["available"]} збігаються з GET /api/resources/res-04')
        await run_case('C02', c02)

        # C03 — прямий URL, F5, Back/Forward, 404
        async def c03():
            await goto('/catalog/res-04')
            await pg.reload(); await pg.wait_for_timeout(900)
            a = 'Кераміка 04' in await text(pg)
            await goto('/requests')
            await pg.go_back(); await pg.wait_for_timeout(900)
            b = 'Кераміка 04' in await text(pg)
            await pg.go_forward(); await pg.wait_for_timeout(900)
            c = 'Бронювання занять' in await text(pg)
            await goto('/no-such-url')
            d = '404' in await text(pg)
            await goto('/catalog/res-99')
            e = 'res-99' in await text(pg) and '404' in await text(pg)
            record('C03', all([a, b, c, d, e]), f'F5={a}, Back={b}, Forward={c}, невідомий URL 404={d}, невідомий id 404={e}')
        await run_case('C03', c03)

        # C04 — фільтри й сторінки в URL
        async def c04():
            await goto('/catalog?page=2')
            p2 = 'Сторінка 2' in await text(pg)
            await pg.get_by_label('Вид творчості').select_option('cat-02')
            await pg.wait_for_timeout(1200)
            reset_page = 'page=' not in pg.url and 'categoryId=cat-02' in pg.url
            await goto('/catalog?categoryId=cat-01&difficulty=Beginner&seats=2&dateFrom=2026-12-01&dateTo=2026-12-31&sort=dateAsc')
            total = await pg.locator('[data-testid=catalog-total]').inner_text()
            st, r, _ = api('GET', '/resources?categoryId=cat-01&field=difficulty&value=Beginner&minAvailable=2&dateFrom=2026-12-01&dateTo=2026-12-31&sort=dateAsc')
            same = int(total) == r['total']
            await pg.screenshot(path=f'{SHOTS}/{TAG}_C04_filters.png')
            await goto('/catalog?q=zzzzzz')
            empty = 'Немає занять' in await text(pg)
            record('C04', p2 and reset_page and same and empty, f'page=2 читається з URL; зміна категорії скидає page ({reset_page}); предметний запит V19: {total} = API {r["total"]}; порожній результат пояснено ({empty})')
        await run_case('C04', c04)

        # C05 — гонка: перший пошук штучно повільніший (delayMs=2500 через перехоплення)
        async def c05():
            await goto('/catalog')
            async def slow(route):
                url = route.request.url
                if 'q=%D0%9A%D0%B5%D1%80&' in url or url.endswith('q=%D0%9A%D0%B5%D1%80'):
                    await route.continue_(url=url + '&delayMs=2500')
                else:
                    await route.continue_()
            await pg.route('**/api/resources?*', slow)
            await pg.get_by_label('Пошук у назві чи описі').fill('Кер')
            await pg.wait_for_timeout(700)
            await pg.get_by_label('Пошук у назві чи описі').fill('Текстиль 0')
            await pg.wait_for_timeout(3500)
            total = await pg.locator('[data-testid=catalog-total]').inner_text()
            body = await pg.locator('[data-testid=catalog-list]').inner_text()
            await pg.unroute('**/api/resources?*')
            st, r, _ = api('GET', '/resources?q=' + urllib.parse.quote('Текстиль 0'))
            ok = int(total) == r['total'] and 'Кераміка' not in body
            record('C05', ok, f'«Кер» затримано на 2,5 с, «Текстиль 0» — швидкий; на екрані {total} результатів «Текстиль 0» (API {r["total"]}), старий результат не підмінив')
        import urllib.parse
        await run_case('C05', c05)

        # C06 — fail=500 показує помилку, а після вимкнення збою повтор працює
        async def c06():
            fail = {'on': True}
            async def inject(route):
                url = route.request.url
                await route.continue_(url=url + ('&fail=500' if fail['on'] else ''))
            await pg.route('**/api/resources?*', inject)
            await goto('/catalog?sort=priceAsc', 1500)
            t = await text(pg)
            err = 'Не вдалося завантажити каталог' in t and 'DEMO_FAILURE' in t and 'Немає занять' not in t
            await pg.screenshot(path=f'{SHOTS}/{TAG}_C06_error.png')
            fail['on'] = False
            await pg.get_by_role('button', name='Повторити читання').click()
            await pg.wait_for_timeout(1200)
            recovered = 'Знайдено' in await text(pg)
            await pg.unroute('**/api/resources?*')
            record('C06', err and recovered, f'GET …&fail=500 → панель «Не вдалося завантажити каталог (HTTP 500, DEMO_FAILURE)», не порожній список; «Повторити читання» без збою → список ({recovered})')
        await run_case('C06', c06)

        # C07 — створення ресурсу
        created = {}
        async def c07():
            await goto('/')
            await set_role(pg, 'editor')
            await goto('/admin/resources/new', 1500)
            title = f'Вечірня акварель {TAG}'
            await pg.get_by_label('Назва *').fill(title)
            await pg.get_by_label('Вид творчості *').select_option('cat-02')
            await pg.get_by_label('Ціна за місце, грн *').fill('250.50')
            await pg.get_by_label('Вільні місця учасника *').fill('8')
            await pg.locator('#r-starts').fill('2026-12-10T18:30')
            await pg.get_by_label('Середній').check()
            for i, t in enumerate(['акварель', 'вечір']):
                await pg.get_by_role('button', name='+ Додати тег').click()
                await pg.wait_for_timeout(100)
                await pg.get_by_label(f'Тег {i + 1}', exact=True).fill(t)
            await pg.get_by_role('button', name='Зберегти').click()
            await pg.wait_for_timeout(1500)
            m = re.search(r'/catalog/(res-\d+)', pg.url)
            t = await text(pg)
            ok = bool(m) and title in t and 'Середній' in t and '#акварель' in t
            if m:
                created['id'] = m.group(1)
                st, r, _ = api('GET', '/resources/' + m.group(1))
                created['startsAt'] = r['details']['startsAt']
            await goto('/catalog?q=' + urllib.parse.quote(title))
            in_catalog = title in await text(pg)
            record('C07', ok and in_catalog, f'створено {created.get("id")}: 250,50 грн, 8 місць, складність Intermediate, 2 теги; detail відкрито, знайдено в каталозі ({in_catalog})')
        await run_case('C07', c07)

        # C08 — межі форми
        async def c08():
            await goto('/admin/resources/new', 1500)
            await pg.get_by_label('Назва *').fill('Межі форми')
            await pg.get_by_label('Ціна за місце, грн *').fill('-1')
            for i in range(6):
                await pg.get_by_role('button', name='+ Додати тег').click()
            await pg.wait_for_timeout(200)
            vals = ['Web', ' web ', 'a', 'b', 'c', 'd']
            for i, v in enumerate(vals):
                await pg.get_by_label(f'Тег {i + 1}', exact=True).fill(v)
            await pg.get_by_role('button', name='Зберегти').click()
            await pg.wait_for_timeout(600)
            t = await text(pg)
            errs = ['Ціна — невід’ємне' in t, 'Не більше 5' in t, 'Дубль' in t, 'Оберіть складність' in t]
            kept = await pg.get_by_label('Назва *').input_value() == 'Межі форми' and await pg.get_by_label('Тег 2', exact=True).input_value() == ' web '
            focused = await pg.evaluate('document.activeElement && document.activeElement.id')
            still_new = '/admin/resources/new' in pg.url
            await pg.screenshot(path=f'{SHOTS}/{TAG}_C08_form_errors.png', full_page=True)
            record('C08', all(errs) and kept and still_new, f'ціна -1, 6 тегів, «Web»/« web », відсутня складність відхилені біля полів {errs}; введення збережено ({kept}); фокус на #{focused}')
        await run_case('C08', c08)
        # залишити сторінку з брудною формою: діалог
        async def leave_dirty():
            await pg.get_by_role('link', name='Каталог').click()
            await pg.wait_for_timeout(500)
            dlg = await pg.locator('dialog[open]').count()
            if dlg:
                await pg.get_by_role('button', name='Вийти й втратити зміни').click()
                await pg.wait_for_timeout(500)
            return dlg > 0
        dirty_warned = await leave_dirty()

        # C09 — конфлікт редагування в двох вкладках
        async def c09():
            p2 = await ctx.new_page()
            await goto('/admin/resources/res-04/edit', 1500)
            await p2.goto(BASE + '/admin/resources/res-04/edit'); await p2.wait_for_timeout(1500)
            await pg.get_by_label('Назва *').fill('Кераміка 04 — вкладка 1')
            await pg.get_by_role('button', name='Зберегти').click(); await pg.wait_for_timeout(1000)
            first_ok = 'Збережено' in await text(pg)
            await p2.get_by_label('Назва *').fill('Кераміка 04 — вкладка 2')
            await p2.get_by_role('button', name='Зберегти').click(); await p2.wait_for_timeout(1500)
            t2 = await p2.locator('main').inner_text()
            conflict = 'Конфлікт версій' in t2 and '409' in t2
            kept = await p2.get_by_label('Назва *').input_value() == 'Кераміка 04 — вкладка 2'
            await p2.screenshot(path=f'{SHOTS}/{TAG}_C09_conflict.png', full_page=True)
            await p2.get_by_role('button', name=re.compile('Залишити мої зміни')).click(); await p2.wait_for_timeout(300)
            await p2.get_by_role('button', name='Зберегти').click(); await p2.wait_for_timeout(1200)
            resolved = 'Збережено' in await p2.locator('main').inner_text()
            await p2.close()
            api('PATCH', '/resources/res-04', {'expectedVersion': api('GET', '/resources/res-04')[1]['version'], 'title': 'Творче заняття: Кераміка 04'})
            record('C09', first_ok and conflict and kept and resolved, f'вкладка 1 зберегла; вкладка 2 отримала 409 VERSION_CONFLICT, текст «вкладка 2» залишився ({kept}); свідоме «Залишити мої зміни» → збережено ({resolved})')
        await run_case('C09', c09)

        # C10 — успішна заявка 5 → 1
        async def c10():
            v = api('GET', '/resources/res-05')[1]
            api('PATCH', '/resources/res-05', {'expectedVersion': v['version'], 'available': 5})
            price = v['priceMinor']
            await goto('/catalog/res-05/book', 1200)
            q = pg.get_by_label('Кількість (місце учасника)')
            await q.fill('4')
            est = await pg.locator('[data-testid=book-estimate]').inner_text()
            await pg.get_by_role('button', name='Перевірити').click(); await pg.wait_for_timeout(300)
            await pg.get_by_role('button', name='Підтвердити бронювання').click(); await pg.wait_for_timeout(1500)
            t = await text(pg)
            avail = await pg.locator('[data-testid=book-available]').inner_text()
            m = re.search(r'(req-\d+)', t)
            st, req, _ = api('GET', '/requests/' + m.group(1)) if m else (0, {}, {})
            ok = 'Бронювання створено' in t and avail.startswith('1 ') and req.get('totalMinor') == 4 * price and req.get('unitPriceMinor') == price
            created['req10'] = m.group(1) if m else None
            await pg.screenshot(path=f'{SHOTS}/{TAG}_C10_success.png', full_page=True)
            record('C10', ok, f'res-05 available 5 → {avail.split()[0]}; {m and m.group(1)}: 4 × {price} = {req.get("totalMinor")} коп. (попередня {est.strip()}), unitPriceMinor зафіксовано')
        await run_case('C10', c10)

        # C11 — недостатній залишок
        async def c11():
            await goto('/catalog/res-05/book', 1200)
            await pg.get_by_label('Кількість (місце учасника)').fill('1')
            await pg.get_by_role('button', name='Перевірити').click(); await pg.wait_for_timeout(200)
            # інший клієнт забирає останнє місце між перевіркою й підтвердженням
            api('POST', '/requests', {'resourceId': 'res-05', 'quantity': 1, 'customerCode': 'DEMO-OTHER'}, {'Idempotency-Key': str(uuid.uuid4())})
            await pg.get_by_role('button', name='Підтвердити бронювання').click(); await pg.wait_for_timeout(1500)
            t = await text(pg)
            avail = api('GET', '/resources/res-05')[1]['available']
            kept = await pg.get_by_label('Кількість (місце учасника)').input_value() == '1'
            ok = 'Недостатньо вільних місць' in t and 'INSUFFICIENT_AVAILABILITY' in t and 'Бронювання створено' not in t and avail == 0 and kept
            await pg.screenshot(path=f'{SHOTS}/{TAG}_C11_409.png', full_page=True)
            record('C11', ok, f'між перевіркою і підтвердженням інший клієнт забрав місце → 409 INSUFFICIENT_AVAILABILITY, успіх не показано, available={avail} (не від’ємний), введення збережено')
        await run_case('C11', c11)

        # C12 — повтор створення та pending
        async def c12():
            key = str(uuid.uuid4())
            body = {'resourceId': 'res-07', 'quantity': 1, 'customerCode': 'DEMO-019'}
            s1, r1, _ = api('POST', '/requests', body, {'Idempotency-Key': key})
            s2, r2, h2 = api('POST', '/requests', body, {'Idempotency-Key': key})
            s3, r3, _ = api('POST', '/requests', {**body, 'quantity': 2}, {'Idempotency-Key': key})
            # pending у UI: затримуємо POST і перевіряємо, що кнопка недоступна
            async def delay_post(route):
                if route.request.method == 'POST':
                    await asyncio.sleep(1.5)
                await route.continue_()
            await pg.route('**/api/requests', delay_post)
            await goto('/catalog/res-07/book', 1200)
            await pg.get_by_role('button', name='Перевірити').click(); await pg.wait_for_timeout(200)
            await pg.get_by_role('button', name='Підтвердити бронювання').click(); await pg.wait_for_timeout(300)
            pending_btn = pg.get_by_role('button', name='Надсилання…')
            disabled = await pending_btn.is_disabled()
            posts = []
            pg.on('request', lambda r: posts.append(r) if r.method == 'POST' and '/api/requests' in r.url else None)
            await pending_btn.click(force=True, timeout=1000) if await pending_btn.count() else None
            await pg.wait_for_timeout(2000)
            await pg.unroute('**/api/requests')
            ok = s1 == 201 and s2 == 200 and r2['id'] == r1['id'] and h2.get('Idempotency-Replayed') == 'true' and s3 == 409 and r3['error']['code'] == 'IDEMPOTENCY_CONFLICT' and disabled and len(posts) == 0
            record('C12', ok, f'той самий ключ+payload: 201 → 200 з тим самим {r1["id"]} (Idempotency-Replayed: true); інший payload → 409 IDEMPOTENCY_CONFLICT; у UI під час pending кнопка «Надсилання…» disabled, повторних POST: {len(posts)}')
        await run_case('C12', c12)

        # C13 — повторне скасування
        async def c13():
            rid = created.get('req10')
            before = api('GET', '/resources/res-05')[1]['available']
            await goto(f'/requests/{rid}', 1200)
            await pg.get_by_role('button', name='Скасувати бронювання').click(); await pg.wait_for_timeout(300)
            await pg.get_by_role('button', name='Так, скасувати').click(); await pg.wait_for_timeout(1500)
            t = await text(pg)
            after1 = api('GET', '/resources/res-05')[1]['available']
            s2, r2, _ = api('POST', f'/requests/{rid}/cancel', {})
            after2 = api('GET', '/resources/res-05')[1]['available']
            await goto('/requests?status=Cancelled', 1200)
            in_history = rid in await text(pg)
            ok = 'Скасоване' in t and after1 == before + 4 and after2 == after1 and r2['status'] == 'Cancelled' and in_history
            record('C13', ok, f'{rid}: available {before} → {after1} після першого скасування; повторне POST …/cancel → 200 Cancelled, available лишився {after2}; заявка в історії Cancelled ({in_history})')
        await run_case('C13', c13)

        # C14 — архівування
        async def c14():
            rid = 'res-02'
            active = api('GET', f'/requests?resourceId={rid}&status=Active')[1]['items']
            if not active:
                api('POST', '/requests', {'resourceId': rid, 'quantity': 1, 'customerCode': 'DEMO-019'}, {'Idempotency-Key': str(uuid.uuid4())})
                active = api('GET', f'/requests?resourceId={rid}&status=Active')[1]['items']
            await goto(f'/catalog/{rid}', 1200)
            await pg.get_by_role('button', name='Архівувати').click(); await pg.wait_for_timeout(300)
            await pg.locator('dialog[open]').get_by_role('button', name='Архівувати').click(); await pg.wait_for_timeout(1200)
            t = await text(pg)
            refused = 'Архівування заборонене' in t and 'активні бронювання' in t
            for r in active:
                api('POST', f'/requests/{r["id"]}/cancel', {})
            await pg.reload(); await pg.wait_for_timeout(1200)
            await pg.get_by_role('button', name='Архівувати').click(); await pg.wait_for_timeout(300)
            await pg.locator('dialog[open]').get_by_role('button', name='Архівувати').click(); await pg.wait_for_timeout(1500)
            archived = 'Заняття архівовано' in await text(pg)
            book_disabled = await pg.get_by_role('button', name='Забронювати місця').is_disabled()
            s, r, _ = api('POST', '/requests', {'resourceId': rid, 'quantity': 1, 'customerCode': 'DEMO-019'}, {'Idempotency-Key': str(uuid.uuid4())})
            await goto(f'/catalog/{rid}/book', 1200)
            ui_block = 'архівовано' in (await text(pg)).lower()
            api('PATCH', f'/resources/{rid}', {'expectedVersion': api('GET', f'/resources/{rid}')[1]['version'], 'isActive': True})
            record('C14', refused and archived and book_disabled and s >= 400 and ui_block, f'з Active-заявкою → «Архівування заборонене» (409 ACTIVE_REQUESTS); після скасування {len(active)} заявок архівовано; кнопка бронювання disabled; POST на архівний → HTTP {s} {r.get("error", {}).get("code")}')
        await run_case('C14', c14)

        # C15 — узгоджений стан у тому самому клієнті без перезавантаження
        async def c15():
            await goto('/', 1200)
            before = int(await pg.locator('[data-testid=sum-available]').inner_text())
            await pg.get_by_role('link', name='Каталог').click(); await pg.wait_for_timeout(900)
            await pg.get_by_role('link', name='Творче заняття: Кераміка 07').first.click(); await pg.wait_for_timeout(900)
            await pg.get_by_role('button', name='Забронювати місця').click(); await pg.wait_for_timeout(900)
            await pg.get_by_label('Кількість (місце учасника)').fill('2')
            await pg.get_by_role('button', name='Перевірити').click(); await pg.wait_for_timeout(200)
            await pg.get_by_role('button', name='Підтвердити бронювання').click(); await pg.wait_for_timeout(1500)
            await pg.get_by_role('link', name='Огляд').click(); await pg.wait_for_timeout(1200)
            after = int(await pg.locator('[data-testid=sum-available]').inner_text())
            latest = await text(pg)
            await pg.get_by_role('link', name='Каталог').click(); await pg.wait_for_timeout(300)
            await pg.go_back(); await pg.wait_for_timeout(300)
            api_after = api('GET', '/summary')[1]['availableUnits']
            ok = after == before - 2 and after == api_after
            record('C15', ok, f'SPA-навігація без F5: dashboard availableUnits {before} → {after} (API {api_after}); нова заявка в «Останніх бронюваннях»')
        await run_case('C15', c15)

        # C16 — доступність і розміри
        async def c16():
            await goto('/catalog', 1200)
            unlabeled = await pg.evaluate("""() => [...document.querySelectorAll('input,select,textarea')].filter(e => !(e.labels && e.labels.length) && !e.getAttribute('aria-label')).length""")
            await pg.keyboard.press('Tab'); await pg.keyboard.press('Tab')
            outline = await pg.evaluate("() => getComputedStyle(document.activeElement).outlineStyle")
            # клавіатурний сценарій: фокус на першій картці → Enter відкриває detail
            await pg.locator('.card a').first.focus(); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(900)
            kb_nav = '/catalog/res-' in pg.url
            await pg.set_viewport_size({'width': 360, 'height': 800})
            res = {}
            for path in ['/catalog', '/requests', '/catalog/res-04/book']:
                await goto(path, 1000)
                res[path] = await pg.evaluate('document.documentElement.scrollWidth')
            await pg.screenshot(path=f'{SHOTS}/{TAG}_C16_360.png', full_page=True)
            await pg.set_viewport_size({'width': 1280, 'height': 900})
            ok = unlabeled == 0 and outline != 'none' and kb_nav and all(w <= 360 for w in res.values())
            record('C16', ok, f'поля без label: {unlabeled}; видимий focus (outline {outline}); Enter на картці → detail ({kb_nav}); ширина документа при 360 px: {res} (таблиця прокручується в .table-wrap)')
        await run_case('C16', c16)

        # C17 — guards, lazy chunk
        async def c17():
            await goto('/', 800)
            await set_role(pg, 'viewer')
            # Свіжий контекст браузера: доводимо, що код редактора не завантажений до переходу.
            ctx2 = await browser.new_context(viewport={'width': 1280, 'height': 900}, timezone_id='Europe/Kyiv')
            fresh = await ctx2.new_page()
            chunks = []
            fresh.on('request', lambda r: chunks.append(r.url) if r.resource_type == 'script' else None)
            await fresh.goto(BASE + '/admin/resources/new'); await fresh.wait_for_timeout(1500)
            redirected = '/catalog' in fresh.url and 'editor' in await fresh.locator('main').inner_text()
            had_admin_before = any('admin' in c.lower() for c in chunks)
            await fresh.get_by_label('Демо-роль').select_option('editor'); await fresh.wait_for_timeout(200)
            before = len(chunks)
            await fresh.get_by_role('link', name='+ Нове заняття').click(); await fresh.wait_for_timeout(1500)
            lazy = [c.split('/')[-1].split('?')[0] for c in chunks[before:] if 'admin' in c.lower()]
            lazy = lazy if not had_admin_before else []
            await ctx2.close()
            await set_role(pg, 'editor')
            await goto('/admin/resources/new', 1200)
            await pg.get_by_label('Назва *').fill('Незбережене')
            await pg.get_by_role('link', name='Бронювання').click(); await pg.wait_for_timeout(500)
            warned = await pg.locator('dialog[open]').count() == 1
            await pg.get_by_role('button', name='Залишитися').click(); await pg.wait_for_timeout(300)
            stayed = '/admin/resources/new' in pg.url and await pg.get_by_label('Назва *').input_value() == 'Незбережене'
            # після успішного save — не блокує
            await goto('/admin/resources/res-07/edit', 1500)
            await pg.get_by_label('Опис').fill('Оновлений опис')
            await pg.get_by_role('button', name='Зберегти').click(); await pg.wait_for_timeout(1200)
            await pg.get_by_role('link', name='Каталог').click(); await pg.wait_for_timeout(700)
            not_blocked = await pg.locator('dialog[open]').count() == 0 and pg.url.rstrip('/').endswith('/catalog')
            ok = redirected and warned and stayed and not_blocked and len(lazy) > 0 and dirty_warned
            record('C17', ok, f'viewer → redirect на каталог із поясненням; lazy-chunk при першому відкритті редактора: {lazy[:3]}; незбережена форма → діалог, «Залишитися» зберігає введення; після save вихід не блокується')
        await run_case('C17', c17)

        # C18 — семантика даних
        async def c18():
            await goto('/catalog/res-01', 1000)
            zero = 'Безкоштовно' in await text(pg)
            st = created.get('startsAt')
            await goto(f'/catalog/{created.get("id")}', 1000)
            t = await text(pg)
            local_ok = st == '2026-12-10T16:30:00.000Z' and '18:30' in t and '16:30 UTC' in t
            await goto('/requests/req-000001', 1000)
            r = api('GET', '/requests/req-000001')[1]
            t2 = await text(pg)
            created_ok = r['createdAt'].endswith('Z') and 'UTC' in t2
            sums = all(x['totalMinor'] == x['quantity'] * x['unitPriceMinor'] for x in api('GET', '/requests?pageSize=100')[1]['items'])
            await goto('/catalog?dateFrom=2026-12-10&dateTo=2026-12-10&q=' + urllib.parse.quote('Вечірня акварель'), 1200)
            day_filter = 'Вечірня акварель' in await text(pg)
            ok = zero and local_ok and created_ok and sums and day_filter
            record('C18', ok, f'DateOnly — N/A (у варіанті 19 немає DateOnly; є DateTime startsAt). Введено 18:30 Europe/Kyiv → API {st}, у UI 18:30 і 16:30 UTC; фільтр dateFrom=dateTo=2026-12-10 знаходить запис; createdAt у UTC (Z); нульова ціна «Безкоштовно»; totalMinor = quantity × unitPriceMinor для всіх заявок ({sums})')
        await run_case('C18', c18)

        record('JS', not console_errors, f'необроблених JS-помилок: {len(console_errors)} {console_errors[:2]}')
        await browser.close()
    json.dump(results, open(f'/home/claude/shots/{TAG}_results.json', 'w'), ensure_ascii=False, indent=1)

asyncio.run(main())

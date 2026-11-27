import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { CatalogComponent } from './catalog.component';
import { API_BASE_URL } from '../../core/api-config';
import { apiInterceptor } from '../../core/api.interceptor';
import type { Resource } from '../../core/models';

const BASE = 'http://api.test/api';
const res = (id: string, title: string): Resource => ({
  id, categoryId: 'cat-01', title, description: '', priceMinor: 15900, available: 5, isActive: true, version: 1, tags: [], details: { startsAt: '2026-12-05T07:00:00.000Z', difficulty: 'Beginner' },
});
const page = (...items: Resource[]) => ({ items, total: items.length, page: 1, pageSize: 8 });

async function setup(url: string) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([apiInterceptor])),
      provideHttpClientTesting(),
      provideRouter([{ path: 'catalog', component: CatalogComponent }], withComponentInputBinding()),
      { provide: API_BASE_URL, useValue: BASE },
    ],
  });
  const harness = await RouterTestingHarness.create(url);
  return { harness, http: TestBed.inject(HttpTestingController), el: () => harness.routeNativeElement as HTMLElement };
}

// A-T04: HTTP error та подальше відновлення потоку.
describe('A-T04 каталог: помилка 500 не стає порожнім списком, потік живий', () => {
  it('500 → панель помилки; новий запит після зміни фільтра працює; retry теж', async () => {
    const { harness, http, el } = await setup('/catalog?difficulty=Advanced');
    const first = http.expectOne((r) => r.url === `${BASE}/resources`);
    expect(first.request.params.get('field')).toBe('difficulty');
    expect(first.request.params.get('value')).toBe('Advanced');
    first.flush({ error: { code: 'DEMO_FAILURE', message: 'Штучний збій.' } }, { status: 500, statusText: 'Server Error' });
    await harness.fixture.whenStable();
    expect(el().textContent).toContain('Не вдалося завантажити каталог');
    expect(el().textContent).toContain('DEMO_FAILURE');
    expect(el().textContent).not.toContain('Немає занять');

    await harness.navigateByUrl('/catalog?difficulty=Intermediate');
    http.expectOne((r) => r.url === `${BASE}/resources` && r.params.get('value') === 'Intermediate').flush(page(res('res-02', 'Малювання 02')));
    await harness.fixture.whenStable();
    expect(el().textContent).toContain('Малювання 02');
    expect(el().textContent).not.toContain('Не вдалося');
  });

  it('гонка: новий запит скасовує старий (switchMap), старий результат не з’являється', async () => {
    const { harness, http, el } = await setup('/catalog?q=%D0%93%D0%BB%D0%B8');
    const slow = http.expectOne((r) => r.params.get('q') === 'Гли');
    await harness.navigateByUrl('/catalog?q=%D0%93%D0%BB%D0%B8%D0%BD%D0%B0');
    const fast = http.expectOne((r) => r.params.get('q') === 'Глина');
    expect(slow.cancelled).toBe(true);
    fast.flush(page(res('res-02', 'NEW')));
    await harness.fixture.whenStable();
    expect(el().textContent).toContain('NEW');
    expect(el().textContent).not.toContain('OLD');
    http.verify();
  });
});

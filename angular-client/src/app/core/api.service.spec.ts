import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApiService } from './api.service';
import { apiInterceptor } from './api.interceptor';
import { API_BASE_URL } from './api-config';
import { DemoRoleService } from './demo-role.service';
import type { AppError, BookingRequest } from './models';

const BASE = 'http://api.test/api';

function setup() {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(withInterceptors([apiInterceptor])), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: BASE }],
  });
  return { api: TestBed.inject(ApiService), http: TestBed.inject(HttpTestingController), role: TestBed.inject(DemoRoleService) };
}

// A-T03: HttpClient success і коректний контракт запиту.
describe('A-T03 ApiService: контракт HTTP-запитів', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('GET /resources серіалізує предметний запит варіанта 19 і повертає типізований DTO', () => {
    const { api, http } = setup();
    let total = -1;
    api.getResources({ categoryId: 'cat-01', field: 'difficulty', value: 'Advanced', dateFrom: '2026-12-01', dateTo: '2026-12-01', minAvailable: 3, sort: 'dateAsc', page: 1, pageSize: 8 }).subscribe((p) => (total = p.total));
    const req = http.expectOne((r) => r.url === `${BASE}/resources`);
    expect(req.request.params.toString()).toBe('categoryId=cat-01&field=difficulty&value=Advanced&dateFrom=2026-12-01&dateTo=2026-12-01&minAvailable=3&sort=dateAsc&page=1&pageSize=8');
    expect(req.request.headers.has('X-Demo-Role')).toBe(false); // viewer
    req.flush({ items: [], total: 0, page: 1, pageSize: 8 });
    expect(total).toBe(0);
  });

  it('POST /requests: JSON body, Idempotency-Key; interceptor додає X-Demo-Role лише для editor', () => {
    const { api, http, role } = setup();
    role.role.set('editor');
    let created: BookingRequest | undefined;
    api.createRequest({ resourceId: 'res-05', quantity: 4, customerCode: 'DEMO-019' }, 'key-123e4567-e89b').subscribe((r) => (created = r));
    const req = http.expectOne(`${BASE}/requests`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ resourceId: 'res-05', quantity: 4, customerCode: 'DEMO-019' });
    expect(req.request.headers.get('Idempotency-Key')).toBe('key-123e4567-e89b');
    expect(req.request.headers.get('X-Demo-Role')).toBe('editor');
    req.flush({ id: 'req-000009', resourceId: 'res-05', quantity: 4, status: 'Active', unitPriceMinor: 15900, totalMinor: 63600, customerCode: 'DEMO-019', createdAt: '2026-11-27T10:00:00.000Z' }, { status: 201, statusText: 'Created' });
    expect(created?.totalMinor).toBe(63600);
    role.role.set('viewer');
  });

  it('PATCH передає expectedVersion; помилка 409 нормалізується interceptor-ом у AppError, а не в порожній успіх', () => {
    const { api, http } = setup();
    let error: AppError | undefined;
    let next = false;
    api.updateResource('res-05', 3, { title: 'Нова' }).subscribe({ next: () => (next = true), error: (e: AppError) => (error = e) });
    const req = http.expectOne(`${BASE}/resources/res-05`);
    expect(req.request.body).toEqual({ expectedVersion: 3, title: 'Нова' });
    req.flush({ error: { code: 'VERSION_CONFLICT', message: 'Версія застаріла.' } }, { status: 409, statusText: 'Conflict' });
    expect(next).toBe(false);
    expect(error).toEqual({ status: 409, code: 'VERSION_CONFLICT', message: 'Версія застаріла.', fields: {} });
  });
});

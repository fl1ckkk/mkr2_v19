import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, shareReplay } from 'rxjs';
import { API_BASE_URL } from './api-config';
import type {
  BookingRequest,
  Category,
  CreateRequestBody,
  Meta,
  Page,
  RequestQuery,
  Resource,
  ResourceQuery,
  ResourceWrite,
  Summary,
} from './models';

type ParamValue = string | number | boolean | undefined;

function toParams(query: object): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(query as Record<string, ParamValue>)) {
    if (value !== undefined && value !== '') params = params.set(key, String(value));
  }
  return params;
}

/**
 * Типізований HTTP-сервіс: ізолює URL, query parameters, DTO та заголовки.
 * Компоненти викликають предметні дії, а не складають HTTP-запити самі.
 */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);
  private categories$?: Observable<Category[]>;

  getMeta(): Observable<Meta> {
    return this.http.get<Meta>(`${this.base}/meta`);
  }

  /** Категорії майже незмінні: один спільний запит на застосунок (resolver + компоненти). */
  getCategories(): Observable<Category[]> {
    this.categories$ ??= this.http.get<{ items: Category[] }>(`${this.base}/categories`).pipe(
      map((r) => r.items),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.categories$;
  }

  /** Скидання кешу категорій, якщо перший запит завершився помилкою. */
  resetCategoriesCache(): void {
    this.categories$ = undefined;
  }

  getResources(query: ResourceQuery): Observable<Page<Resource>> {
    return this.http.get<Page<Resource>>(`${this.base}/resources`, { params: toParams(query) });
  }

  getResource(id: string): Observable<Resource> {
    return this.http.get<Resource>(`${this.base}/resources/${encodeURIComponent(id)}`);
  }

  getRequests(query: RequestQuery): Observable<Page<BookingRequest>> {
    return this.http.get<Page<BookingRequest>>(`${this.base}/requests`, { params: toParams({ sort: 'createdDesc', ...query }) });
  }

  getRequest(id: string): Observable<BookingRequest> {
    return this.http.get<BookingRequest>(`${this.base}/requests/${encodeURIComponent(id)}`);
  }

  getSummary(): Observable<Summary> {
    return this.http.get<Summary>(`${this.base}/summary`);
  }

  createResource(body: ResourceWrite): Observable<Resource> {
    return this.http.post<Resource>(`${this.base}/resources`, body);
  }

  updateResource(id: string, expectedVersion: number, patch: Partial<ResourceWrite>): Observable<Resource> {
    return this.http.patch<Resource>(`${this.base}/resources/${encodeURIComponent(id)}`, { expectedVersion, ...patch });
  }

  archiveResource(id: string): Observable<Resource> {
    return this.http.delete<Resource>(`${this.base}/resources/${encodeURIComponent(id)}`);
  }

  /** POST заявки зі стабільним Idempotency-Key одного наміру. Автоматичного retry немає. */
  createRequest(body: CreateRequestBody, idempotencyKey: string): Observable<BookingRequest> {
    return this.http.post<BookingRequest>(`${this.base}/requests`, body, {
      headers: new HttpHeaders({ 'Idempotency-Key': idempotencyKey }),
    });
  }

  cancelRequest(id: string): Observable<BookingRequest> {
    return this.http.post<BookingRequest>(`${this.base}/requests/${encodeURIComponent(id)}/cancel`, {});
  }

  resetDemo(): Observable<unknown> {
    return this.http.post(`${this.base}/_demo/reset`, {});
  }
}

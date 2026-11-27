import { isCalendarDate, isDifficulty } from '../../core/domain';
import type { Difficulty, ResourceQuery, ResourceSort } from '../../core/models';

export const CATALOG_PAGE_SIZE = 8;

/**
 * Стан фільтрів каталогу живе в URL (власник — Router query parameters).
 * Тут — чистий розбір і серіалізація, щоб Back/Forward і пряме посилання відновлювали той самий стан.
 */
export interface CatalogFilters {
  q: string;
  categoryId: string;
  difficulty: Difficulty | '';
  /** Ціна у цілих гривнях (зручно в URL); у запит до API перетворюється в копійки. */
  minPrice: number | null;
  maxPrice: number | null;
  seats: number | null;
  dateFrom: string;
  dateTo: string;
  sort: ResourceSort;
  page: number;
}

export const SORTS: readonly ResourceSort[] = ['title', 'priceAsc', 'priceDesc', 'dateAsc'];

export const SORT_LABELS: Record<ResourceSort, string> = {
  title: 'За назвою',
  priceAsc: 'Ціна ↑',
  priceDesc: 'Ціна ↓',
  dateAsc: 'За часом початку',
};

export const DEFAULT_FILTERS: CatalogFilters = {
  q: '',
  categoryId: '',
  difficulty: '',
  minPrice: null,
  maxPrice: null,
  seats: null,
  dateFrom: '',
  dateTo: '',
  sort: 'title',
  page: 1,
};

function parseNonNegativeInt(raw: string | null, max: number): number | null | 'invalid' {
  if (raw === null || raw === '') return null;
  if (!/^\d+$/.test(raw)) return 'invalid';
  const value = Number(raw);
  return Number.isSafeInteger(value) && value <= max ? value : 'invalid';
}

/** Розбирає URL; некоректні значення відкидаються і повертаються у списку warnings. */
export function parseCatalogParams(search: { get(name: string): string | null }): { filters: CatalogFilters; warnings: string[] } {
  const warnings: string[] = [];
  const filters: CatalogFilters = { ...DEFAULT_FILTERS };

  filters.q = (search.get('q') ?? '').slice(0, 120);

  const categoryId = search.get('categoryId') ?? '';
  if (categoryId && !/^cat-\d{2}$/.test(categoryId)) warnings.push('Некоректний вид творчості в URL проігноровано.');
  else filters.categoryId = categoryId;

  const difficulty = search.get('difficulty') ?? '';
  if (difficulty && !isDifficulty(difficulty)) warnings.push('Невідому складність у URL проігноровано.');
  else filters.difficulty = difficulty as Difficulty | '';

  const numeric: Array<['minPrice' | 'maxPrice' | 'seats', number, string]> = [
    ['minPrice', 1_000_000, 'Мінімальна ціна'],
    ['maxPrice', 1_000_000, 'Максимальна ціна'],
    ['seats', 10_000, 'Кількість місць'],
  ];
  for (const [key, max, label] of numeric) {
    const parsed = parseNonNegativeInt(search.get(key), max);
    if (parsed === 'invalid') warnings.push(`${label}: значення в URL не є цілим числом — проігноровано.`);
    else filters[key] = parsed;
  }
  if (filters.seats === 0) filters.seats = null;

  for (const key of ['dateFrom', 'dateTo'] as const) {
    const value = search.get(key) ?? '';
    if (value && !isCalendarDate(value)) warnings.push(`Дата ${key} у URL некоректна — проігноровано.`);
    else filters[key] = value;
  }

  const sort = search.get('sort') ?? 'title';
  if ((SORTS as readonly string[]).includes(sort)) filters.sort = sort as ResourceSort;
  else warnings.push('Невідоме сортування в URL — застосовано «За назвою».');

  const page = parseNonNegativeInt(search.get('page'), 1_000_000);
  if (page === 'invalid' || page === 0) warnings.push('Номер сторінки некоректний — показано сторінку 1.');
  else if (page !== null) filters.page = page;

  return { filters, warnings };
}

/** Міжпольові перевірки фільтра (min ≤ max, from ≤ to). Порушення блокують запит. */
export function validateCatalogFilters(filters: CatalogFilters): Partial<Record<'price' | 'date', string>> {
  const errors: Partial<Record<'price' | 'date', string>> = {};
  if (filters.minPrice !== null && filters.maxPrice !== null && filters.minPrice > filters.maxPrice)
    errors.price = 'Мінімальна ціна не може перевищувати максимальну.';
  if (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo)
    errors.date = 'Дата «від» не може бути пізніше дати «до».';
  return errors;
}

/** Фільтри → об'єкт queryParams Router (типові значення пропускаються). */
export function toQueryParams(filters: CatalogFilters): Record<string, string> {
  const params = new Map<string, string>();
  if (filters.q) params.set('q', filters.q);
  if (filters.categoryId) params.set('categoryId', filters.categoryId);
  if (filters.difficulty) params.set('difficulty', filters.difficulty);
  if (filters.minPrice !== null) params.set('minPrice', String(filters.minPrice));
  if (filters.maxPrice !== null) params.set('maxPrice', String(filters.maxPrice));
  if (filters.seats !== null) params.set('seats', String(filters.seats));
  if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
  if (filters.dateTo) params.set('dateTo', filters.dateTo);
  if (filters.sort !== 'title') params.set('sort', filters.sort);
  if (filters.page !== 1) params.set('page', String(filters.page));
  return Object.fromEntries(params);
}

/** Зміна будь-якого фільтра, крім самої сторінки, скидає page на 1. */
export function applyFilterChange(current: CatalogFilters, patch: Partial<CatalogFilters>): CatalogFilters {
  const next = { ...current, ...patch };
  if (!('page' in patch)) next.page = 1;
  return next;
}

/** Фільтри UI → параметри API (гривні → копійки, difficulty → field/value). */
export function toResourceQuery(filters: CatalogFilters): ResourceQuery {
  const query: ResourceQuery = { sort: filters.sort, page: filters.page, pageSize: CATALOG_PAGE_SIZE };
  if (filters.q.trim()) query.q = filters.q.trim();
  if (filters.categoryId) query.categoryId = filters.categoryId;
  if (filters.difficulty) {
    query.field = 'difficulty';
    query.value = filters.difficulty;
  }
  if (filters.minPrice !== null) query.minPriceMinor = filters.minPrice * 100;
  if (filters.maxPrice !== null) query.maxPriceMinor = filters.maxPrice * 100;
  if (filters.seats !== null) query.minAvailable = filters.seats;
  if (filters.dateFrom) query.dateFrom = filters.dateFrom;
  if (filters.dateTo) query.dateTo = filters.dateTo;
  return query;
}

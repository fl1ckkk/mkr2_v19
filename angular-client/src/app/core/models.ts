// DTO контракту Starter_API 1.0 (спільні з React-клієнтом за змістом) (варіант 19 «Майстерня творчості»).
// Типи описують саме JSON, який надсилає/повертає API; перетворення для форм — у domain.ts.

export type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced';
export type RequestStatus = 'Active' | 'Cancelled';
export type ResourceSort = 'title' | 'priceAsc' | 'priceDesc' | 'dateAsc';
export type DemoRole = 'viewer' | 'editor';

export interface Category {
  id: string;
  name: string;
}

export interface ResourceDetails {
  /** ISO 8601 UTC, напр. 2026-12-01T07:00:00.000Z */
  startsAt: string;
  difficulty: Difficulty;
}

export interface Resource {
  id: string;
  categoryId: string;
  title: string;
  description: string;
  priceMinor: number;
  available: number;
  isActive: boolean;
  version: number;
  tags: string[];
  details: ResourceDetails;
}

export interface BookingRequest {
  id: string;
  resourceId: string;
  quantity: number;
  status: RequestStatus;
  unitPriceMinor: number;
  totalMinor: number;
  customerCode: string;
  createdAt: string;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Summary {
  resourceCount: number;
  activeResourceCount: number;
  availableUnits: number;
  activeRequestCount: number;
  cancelledRequestCount: number;
  reservedUnits: number;
  activeAmountMinor: number;
}

export interface MetaField {
  name: string;
  type: string;
  description: string;
  enum?: string[];
}

export interface Meta {
  apiVersion: string;
  variant: number;
  title: string;
  labels: { category: string; resource: string; request: string };
  unit: string;
  fields: MetaField[];
  dateField: string | null;
  timeZone: string;
}

/** Параметри GET /resources, які клієнт реально надсилає. */
export interface ResourceQuery {
  q?: string;
  categoryId?: string;
  minPriceMinor?: number;
  maxPriceMinor?: number;
  minAvailable?: number;
  dateFrom?: string;
  dateTo?: string;
  field?: 'difficulty';
  value?: Difficulty;
  sort?: ResourceSort;
  page?: number;
  pageSize?: number;
  includeInactive?: boolean;
}

export interface RequestQuery {
  status?: RequestStatus;
  resourceId?: string;
  page?: number;
  pageSize?: number;
}

export interface ResourceWrite {
  categoryId: string;
  title: string;
  description: string;
  priceMinor: number;
  available: number;
  isActive: boolean;
  tags: string[];
  details: ResourceDetails;
}

export interface CreateRequestBody {
  resourceId: string;
  quantity: number;
  customerCode: string;
}

/** Тіло помилки API: { error: { code, message, fields? } } */
export interface ApiErrorBody {
  error: { code: string; message: string; fields?: Record<string, string> };
}

/** Нормалізована помилка, з якою працюють компоненти. */
export interface AppError {
  status: number | 'NETWORK';
  code: string;
  message: string;
  fields: Record<string, string>;
}

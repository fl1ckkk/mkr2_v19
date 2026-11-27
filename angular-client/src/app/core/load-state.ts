import { Observable, catchError, map, of, scan, startWith } from 'rxjs';
import type { AppError } from './models';
import { toAppError } from './app-error';

export interface LoadState<T> {
  status: 'loading' | 'success' | 'error';
  data?: T;
  error?: AppError;
  /** true, якщо показуються попередні дані під час оновлення. */
  refreshing?: boolean;
}

/**
 * Обгортає одноразовий HTTP у стани loading → success | error.
 * catchError всередині (у switchMap) — тому після помилки зовнішній потік живий і наступний пошук працює.
 */
export function toLoadState<T>(source: Observable<T>): Observable<LoadState<T>> {
  return source.pipe(
    map((data): LoadState<T> => ({ status: 'success', data })),
    startWith<LoadState<T>>({ status: 'loading' }),
    catchError((error: unknown) => of<LoadState<T>>({ status: 'error', error: toAppError(error) })),
  );
}

/** Під час нового завантаження залишає попередні дані з позначкою refreshing. */
export function keepPreviousData<T>() {
  return scan<LoadState<T>, LoadState<T>>(
    (prev, next) => (next.status === 'loading' && prev.data !== undefined ? { status: 'loading', data: prev.data, refreshing: true } : next),
    { status: 'loading' },
  );
}

/** Початкове значення для toSignal: «завантаження» будь-якого типу. */
export const LOADING: LoadState<never> = { status: 'loading' };

import { HttpErrorResponse } from '@angular/common/http';
import type { AppError } from './models';

/** Нормалізує HttpErrorResponse у AppError. Використовується в interceptor. */
export function toAppError(error: unknown): AppError {
  if (isAppError(error)) return error;
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return { status: 'NETWORK', code: 'NETWORK', message: 'Немає відповіді від API. Перевірте, чи запущено сервер, і спробуйте ще раз.', fields: {} };
    }
    const body = error.error as { error?: { code?: string; message?: string; fields?: Record<string, string> } } | null;
    return {
      status: error.status,
      code: body?.error?.code ?? `HTTP_${error.status}`,
      message: body?.error?.message ?? `Сервер повернув помилку ${error.status}.`,
      fields: body?.error?.fields ?? {},
    };
  }
  return { status: 'NETWORK', code: 'UNKNOWN', message: 'Невідома помилка.', fields: {} };
}

export function isAppError(value: unknown): value is AppError {
  return !!value && typeof value === 'object' && 'code' in value && 'message' in value && 'fields' in value && 'status' in value;
}

/** Невизначений результат POST: повторюємо лише з тим самим Idempotency-Key. */
export function isUncertainOutcome(error: AppError): boolean {
  return error.status === 'NETWORK' || (typeof error.status === 'number' && error.status >= 500);
}

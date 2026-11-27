import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { API_BASE_URL } from './api-config';
import { DemoRoleService } from './demo-role.service';
import { toAppError } from './app-error';

/**
 * Functional interceptor:
 *  1) додає X-Demo-Role: editor для запитів до нашого API (лише демо!);
 *  2) нормалізує помилку в AppError і ПЕРЕКИДАЄ її далі — не перетворює на порожній успіх.
 */
export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  const base = inject(API_BASE_URL);
  const role = inject(DemoRoleService);
  if (!req.url.startsWith(base)) return next(req);
  const prepared = role.isEditor() ? req.clone({ setHeaders: { 'X-Demo-Role': 'editor' } }) : req;
  return next(prepared).pipe(catchError((error: unknown) => throwError(() => toAppError(error))));
};

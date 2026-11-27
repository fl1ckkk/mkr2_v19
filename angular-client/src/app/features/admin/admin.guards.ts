import { inject } from '@angular/core';
import { CanDeactivateFn, CanMatchFn, ResolveFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { toAppError } from '../../core/app-error';
import { DemoRoleService } from '../../core/demo-role.service';
import type { AppError, Category, Resource } from '../../core/models';

/**
 * Demo role guard (canMatch): для viewer код редактора навіть не завантажується,
 * а користувач отримує зрозумілий redirect. Це лише UX — сервер сам відповідає 403.
 */
export const editorGuard: CanMatchFn = () => {
  const role = inject(DemoRoleService);
  const router = inject(Router);
  return role.isEditor() ? true : router.createUrlTree(['/catalog'], { queryParams: { denied: 'editor' } });
};

export interface HasUnsavedChanges {
  hasUnsavedChanges(): boolean;
  confirmLeave(): Promise<boolean>;
}

/** Functional CanDeactivate: попереджає лише за реально незбережених змін. */
export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = (component) =>
  component.hasUnsavedChanges() ? component.confirmLeave() : true;

export type ResourceResolveResult = { resource: Resource } | { error: AppError };

/** Resolver редактора: помилка/невідомий ID → контрольований стан, а не вічне очікування навігації. */
export const resourceResolver: ResolveFn<ResourceResolveResult> = (route) =>
  inject(ApiService)
    .getResource(route.paramMap.get('resourceId') ?? '')
    .pipe(
      map((resource) => ({ resource })),
      catchError((e: unknown) => of({ error: toAppError(e) })),
    );

/** Resolver категорій (спільний кеш ApiService). При помилці — порожній список, сторінка покаже попередження. */
export const categoriesResolver: ResolveFn<Category[]> = () => {
  const api = inject(ApiService);
  return api.getCategories().pipe(
    catchError(() => {
      api.resetCategoriesCache();
      return of([] as Category[]);
    }),
  );
};

import { Component, computed, inject } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, combineLatest, debounceTime, distinctUntilChanged, filter, map, of, startWith, switchMap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { DataSyncService } from '../../core/data-sync.service';
import { DIFFICULTIES } from '../../core/domain';
import { keepPreviousData, toLoadState, LOADING } from '../../core/load-state';
import type { Category, Difficulty, ResourceSort } from '../../core/models';
import { SelectionService } from '../../core/selection.service';
import { FieldErrorComponent } from '../../shared/field-error.component';
import { DifficultyLabelPipe } from '../../shared/pipes';
import { ResourceCardComponent } from '../../shared/resource-card.component';
import { StatusPanelComponent } from '../../shared/status-panel.component';
import {
  CATALOG_PAGE_SIZE,
  DEFAULT_FILTERS,
  SORT_LABELS,
  SORTS,
  applyFilterChange,
  parseCatalogParams,
  toQueryParams,
  toResourceQuery,
  validateCatalogFilters,
} from './catalog-params';

/** Міжпольова перевірка фільтра: min ≤ max ціни та dateFrom ≤ dateTo. */
export const rangeValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const v = group.value as { minPrice: number | null; maxPrice: number | null; dateFrom: string; dateTo: string };
  const errors: ValidationErrors = {};
  if (v.minPrice !== null && v.maxPrice !== null && v.minPrice > v.maxPrice) errors['priceRange'] = 'Мінімальна ціна не може перевищувати максимальну.';
  if (v.dateFrom && v.dateTo && v.dateFrom > v.dateTo) errors['dateRange'] = 'Дата «від» не може бути пізніше дати «до».';
  return Object.keys(errors).length ? errors : null;
};

@Component({
  selector: 'app-catalog',
  imports: [ReactiveFormsModule, ResourceCardComponent, StatusPanelComponent, FieldErrorComponent, DifficultyLabelPipe],
  templateUrl: './catalog.component.html',
})
export class CatalogComponent {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly sync = inject(DataSyncService);
  protected readonly selection = inject(SelectionService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly retry$ = new Subject<void>();

  protected readonly difficulties = DIFFICULTIES;
  protected readonly sorts = SORTS;
  protected readonly sortLabels = SORT_LABELS;

  /** Категорії отримано resolver-ом (жодного другого запиту в init). */
  protected readonly categories = toSignal(this.route.data.pipe(map((d) => (d['categories'] as Category[] | undefined) ?? [])), { initialValue: [] });

  readonly form = this.fb.group(
    {
      q: this.fb.control(''),
      categoryId: this.fb.control(''),
      difficulty: this.fb.control<Difficulty | ''>(''),
      seats: this.fb.control<number | null>(null),
      minPrice: this.fb.control<number | null>(null),
      maxPrice: this.fb.control<number | null>(null),
      dateFrom: this.fb.control(''),
      dateTo: this.fb.control(''),
      sort: this.fb.control<ResourceSort>('title'),
    },
    { validators: rangeValidator },
  );

  /** Джерело істини — query parameters Router; усе нижче похідне. */
  private readonly parsed$ = this.route.queryParamMap.pipe(map((p) => parseCatalogParams(p)));
  protected readonly parsed = toSignal(this.parsed$, { initialValue: { filters: DEFAULT_FILTERS, warnings: [] as string[] } });
  protected readonly filters = computed(() => this.parsed().filters);
  protected readonly urlErrors = computed(() => validateCatalogFilters(this.filters()));

  /**
   * Потік даних: queryParams → (зміна ревізії / retry) → switchMap(HTTP).
   * switchMap відписується від попереднього HTTP (скасовує його), тому старий повільний
   * результат не підміняє новий. catchError — усередині toLoadState, потік не вмирає.
   */
  protected readonly state = toSignal(
    combineLatest([
      this.parsed$.pipe(
        map(({ filters }) => filters),
        map((f) => ({ f, invalid: Object.keys(validateCatalogFilters(f)).length > 0 })),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      ),
      toObservable(this.sync.revision),
      this.retry$.pipe(startWith(undefined)),
    ]).pipe(
      switchMap(([{ f, invalid }]) => (invalid ? of({ status: 'success' as const, data: undefined }) : toLoadState(this.api.getResources(toResourceQuery(f))))),
      keepPreviousData(),
    ),
    { initialValue: LOADING },
  );

  protected readonly totalPages = computed(() => {
    const data = this.state().data;
    return data ? Math.max(1, Math.ceil(data.total / CATALOG_PAGE_SIZE)) : 1;
  });

  constructor() {
    // URL → форма (Back/Forward, пряме посилання) без зворотного циклу (emitEvent: false).
    this.parsed$.pipe(takeUntilDestroyed()).subscribe(({ filters }) => {
      this.form.setValue(
        {
          q: filters.q,
          categoryId: filters.categoryId,
          difficulty: filters.difficulty,
          seats: filters.seats,
          minPrice: filters.minPrice,
          maxPrice: filters.maxPrice,
          dateFrom: filters.dateFrom,
          dateTo: filters.dateTo,
          sort: filters.sort,
        },
        { emitEvent: false },
      );
    });

    // Форма → URL: debounce введення, лише валідні значення; новий фільтр скидає page.
    this.form.valueChanges
      .pipe(
        debounceTime(300),
        filter(() => this.form.valid),
        map(() => this.form.getRawValue()),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        takeUntilDestroyed(),
      )
      .subscribe((value) => {
        const current = this.filters();
        const next = applyFilterChange(current, { ...value, seats: value.seats && value.seats > 0 ? value.seats : null });
        const onlyText = current.q !== next.q && JSON.stringify({ ...current, q: '', page: 1 }) === JSON.stringify({ ...next, q: '', page: 1 });
        void this.router.navigate([], { relativeTo: this.route, queryParams: toQueryParams(next), replaceUrl: onlyText });
      });
  }

  protected goToPage(page: number): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: toQueryParams(applyFilterChange(this.filters(), { page })) });
  }

  protected resetFilters(): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: {} });
  }

  protected retry(): void {
    this.retry$.next();
  }

  protected categoryName(id: string): string | undefined {
    return this.categories().find((c) => c.id === id)?.name;
  }
}

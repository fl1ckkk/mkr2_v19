import { Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { combineLatest, merge, switchMap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { isUncertainOutcome, toAppError } from '../../core/app-error';
import { DataSyncService } from '../../core/data-sync.service';
import { estimateTotalMinor } from '../../core/domain';
import { toLoadState, LOADING } from '../../core/load-state';
import type { AppError, BookingRequest, Resource } from '../../core/models';
import { DifficultyBadgeComponent } from '../../shared/badges.component';
import { FieldErrorComponent } from '../../shared/field-error.component';
import { FocusFirstInvalidDirective } from '../../shared/focus-first-invalid.directive';
import { LocalDateTimePipe, MoneyPipe } from '../../shared/pipes';
import { StatusPanelComponent } from '../../shared/status-panel.component';
import { NotFoundComponent } from '../not-found.component';

type Step = 'input' | 'review' | 'submitting' | 'success' | 'failed';

export function wholeNumberValidator(control: AbstractControl<number | null>): ValidationErrors | null {
  const v = control.value;
  return v === null || Number.isSafeInteger(v) ? null : { wholeNumber: true };
}

@Component({
  selector: 'app-booking',
  imports: [ReactiveFormsModule, RouterLink, StatusPanelComponent, FieldErrorComponent, DifficultyBadgeComponent, MoneyPipe, LocalDateTimePipe, FocusFirstInvalidDirective, NotFoundComponent],
  templateUrl: './booking.component.html',
})
export class BookingComponent {
  readonly resourceId = input.required<string>();
  private readonly api = inject(ApiService);
  private readonly sync = inject(DataSyncService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly step = signal<Step>('input');
  /** Один ключ на один намір створення; зміна payload скидає ключ. */
  readonly idempotencyKey = signal<string | null>(null);
  readonly result = signal<BookingRequest | null>(null);
  readonly failure = signal<AppError | null>(null);
  readonly uncertain = signal(false);

  readonly form = this.fb.group({
    quantity: this.fb.control<number | null>(1, [Validators.required, Validators.min(1), Validators.max(10000), wholeNumberValidator]),
    customerCode: this.fb.control('DEMO-019', [Validators.required, Validators.pattern(/^[A-Za-z0-9_-]{2,40}$/)]),
  });

  protected readonly resourceState = toSignal(
    combineLatest([toObservable(this.resourceId), toObservable(this.sync.revision)]).pipe(switchMap(([id]) => toLoadState(this.api.getResource(id)))),
    { initialValue: LOADING },
  );
  /** Останній успішно прочитаний ресурс (не зникає під час перечитування після 409). */
  private readonly lastResource = signal<Resource | undefined>(undefined);
  readonly resource = computed(() => this.resourceState().data ?? this.lastResource());

  private readonly quantity = toSignal(this.form.controls.quantity.valueChanges, { initialValue: this.form.controls.quantity.value });
  /** Попередня вартість: читає signals quantity і resource. Окремої копії total немає. */
  readonly estimate = computed(() => {
    const q = this.quantity();
    const r = this.resource();
    return q === null || !r ? null : estimateTotalMinor(q, r.priceMinor);
  });

  constructor() {
    toObservable(this.resourceState)
      .pipe(takeUntilDestroyed())
      .subscribe((s) => {
        if (s.data) this.lastResource.set(s.data);
      });
    // Новий payload = новий намір: ключ скидається.
    merge(this.form.controls.quantity.valueChanges, this.form.controls.customerCode.valueChanges)
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        this.idempotencyKey.set(null);
        this.uncertain.set(false);
      });
  }

  protected quantityError(): string | null {
    const c = this.form.controls.quantity;
    if (!(c.touched || c.dirty) || c.valid) return null;
    if (c.hasError('server')) return c.getError('server') as string;
    if (c.hasError('overAvailable')) return `Зараз вільно лише ${this.resource()?.available ?? 0} місць учасника.`;
    return 'Кількість місць — ціле число від 1.';
  }

  protected codeError(): string | null {
    const c = this.form.controls.customerCode;
    return (c.touched || c.dirty) && c.invalid ? 'Код учасника: 2–40 латинських літер, цифр, «-» або «_» (вигаданий).' : null;
  }

  review(): void {
    const r = this.resource();
    if (!r || this.step() === 'submitting') return;
    this.form.markAllAsTouched();
    const q = this.form.controls.quantity;
    if (q.value !== null && q.value > r.available) q.setErrors({ ...(q.errors ?? {}), overAvailable: true });
    if (this.form.invalid) {
      this.step.set('input');
      return;
    }
    this.failure.set(null);
    this.step.set('review');
  }

  back(): void {
    this.step.set('input');
  }

  submit(): void {
    const r = this.resource();
    const canSubmit = this.step() === 'review' || (this.step() === 'failed' && this.uncertain());
    if (!r || !canSubmit) return; // захист від подвійного натискання
    const key = this.idempotencyKey() ?? crypto.randomUUID();
    this.idempotencyKey.set(key);
    this.step.set('submitting');
    const value = this.form.getRawValue();
    this.api.createRequest({ resourceId: r.id, quantity: value.quantity ?? 0, customerCode: value.customerCode.trim() }, key).subscribe({
      next: (request) => {
        this.result.set(request);
        this.step.set('success');
        this.sync.notifyChanged(); // перечитати ресурс, каталог, заявки, summary
      },
      error: (e: unknown) => {
        const error = toAppError(e);
        const uncertain = isUncertainOutcome(error);
        this.failure.set(error);
        this.uncertain.set(uncertain);
        if (!uncertain) this.idempotencyKey.set(null);
        if (error.fields['quantity']) this.form.controls.quantity.setErrors({ server: error.fields['quantity'] });
        this.step.set('failed');
        // 409: залишок змінився — перечитуємо ресурс; введення форми не чіпаємо.
        if (error.code === 'INSUFFICIENT_AVAILABILITY') this.sync.notifyChanged();
      },
    });
  }

  protected editable(): boolean {
    return this.step() === 'input' || (this.step() === 'failed' && !this.uncertain());
  }
}

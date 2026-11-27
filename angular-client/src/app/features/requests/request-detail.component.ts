import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, combineLatest, of, switchMap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { toAppError } from '../../core/app-error';
import { DataSyncService } from '../../core/data-sync.service';
import { formatUtc } from '../../core/domain';
import { toLoadState, LOADING } from '../../core/load-state';
import type { AppError, BookingRequest } from '../../core/models';
import { StatusBadgeComponent } from '../../shared/badges.component';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog.component';
import { LocalDateTimePipe, MoneyPipe } from '../../shared/pipes';
import { StatusPanelComponent } from '../../shared/status-panel.component';
import { NotFoundComponent } from '../not-found.component';
import { BookingActionsService } from './booking-actions.service';

@Component({
  selector: 'app-request-detail',
  imports: [RouterLink, StatusPanelComponent, StatusBadgeComponent, ConfirmDialogComponent, MoneyPipe, LocalDateTimePipe, NotFoundComponent],
  template: `
    @switch (state().status) {
      @case ('loading') { <app-status-panel kind="loading" /> }
      @case ('error') {
        @if (state().error?.status === 404) { <app-not-found [what]="'Бронювання «' + requestId() + '» не знайдено'" /> }
        @else { <app-status-panel kind="error" [error]="state().error" [retryable]="true" (retry)="tick.set(tick() + 1)" /> }
      }
      @case ('success') {
        @if (state().data; as req) {
          <article aria-labelledby="rd-title">
            <p><a routerLink="/requests">← До бронювань</a></p>
            <h1 id="rd-title">Бронювання {{ req.id }}</h1>
            <p><app-status-badge [status]="req.status" /></p>
            <dl class="details">
              <dt>Заняття</dt><dd><a [routerLink]="['/catalog', req.resourceId]">{{ resource()?.title ?? req.resourceId }}</a></dd>
              <dt>Кількість</dt><dd>{{ req.quantity }} місць учасника</dd>
              <dt>Ціна за місце (зафіксована при створенні)</dt><dd>{{ req.unitPriceMinor | money }}</dd>
              <dt>Сума</dt><dd data-testid="request-total">{{ req.totalMinor | money }}</dd>
              @if (resource(); as res) {
                @if (res.priceMinor !== req.unitPriceMinor) { <dt>Поточна ціна заняття</dt><dd>{{ res.priceMinor | money }} — на цю заявку не впливає</dd> }
              }
              <dt>Код учасника</dt><dd>{{ req.customerCode }}</dd>
              <dt>Створено</dt><dd>{{ req.createdAt | localDateTime }} <small class="muted">({{ utc(req.createdAt) }})</small></dd>
            </dl>
            @if (notice()) { <app-status-panel kind="info" [title]="notice()!" /> }
            @if (cancelError(); as e) { <app-status-panel kind="error" title="Не вдалося скасувати" [error]="e" /> }
            @if (req.status === 'Active') {
              <button type="button" class="danger" (click)="confirmOpen.set(true)">Скасувати бронювання</button>
            } @else {
              <p class="muted">Заявку вже скасовано. Вона залишається в історії; повторне скасування не повертає місця вдруге.</p>
            }
            <app-confirm-dialog [open]="confirmOpen()" title="Скасувати бронювання?" confirmLabel="Так, скасувати" cancelLabel="Ні" [busy]="busy()" (confirmed)="cancel(req)" (cancelled)="confirmOpen.set(false)">
              <p>{{ req.quantity }} місць буде повернуто один раз.</p>
            </app-confirm-dialog>
          </article>
        }
      }
    }
  `,
})
export class RequestDetailComponent {
  readonly requestId = input.required<string>();
  private readonly api = inject(ApiService);
  private readonly sync = inject(DataSyncService);
  private readonly actions = inject(BookingActionsService);
  protected readonly tick = signal(0);
  protected readonly confirmOpen = signal(false);
  protected readonly busy = signal(false);
  protected readonly notice = signal<string | null>(null);
  protected readonly cancelError = signal<AppError | null>(null);
  protected utc = formatUtc;

  protected readonly state = toSignal(
    combineLatest([toObservable(this.requestId), toObservable(this.sync.revision), toObservable(this.tick)]).pipe(switchMap(([id]) => toLoadState(this.api.getRequest(id)))),
    { initialValue: LOADING },
  );
  private readonly resourceId = computed(() => this.state().data?.resourceId);
  protected readonly resource = toSignal(
    combineLatest([toObservable(this.resourceId), toObservable(this.sync.revision)]).pipe(switchMap(([id]) => (id ? this.api.getResource(id).pipe(catchError(() => of(undefined))) : of(undefined)))),
  );

  protected cancel(req: BookingRequest): void {
    this.busy.set(true);
    this.actions.cancel(req).subscribe({
      next: ({ request, alreadyCancelled }) => {
        this.notice.set(alreadyCancelled ? 'Заявка вже була скасована — залишок повторно не збільшено.' : `Скасовано, ${request.quantity} місць повернуто API.`);
        this.busy.set(false);
        this.confirmOpen.set(false);
      },
      error: (e: unknown) => {
        this.cancelError.set(toAppError(e));
        this.busy.set(false);
        this.confirmOpen.set(false);
      },
    });
  }
}

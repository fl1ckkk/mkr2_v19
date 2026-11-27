import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { combineLatest, map, switchMap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { toAppError } from '../../core/app-error';
import { DataSyncService } from '../../core/data-sync.service';
import { keepPreviousData, toLoadState, LOADING } from '../../core/load-state';
import type { AppError, BookingRequest, RequestStatus } from '../../core/models';
import { StatusBadgeComponent } from '../../shared/badges.component';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog.component';
import { LocalDateTimePipe, MoneyPipe } from '../../shared/pipes';
import { StatusPanelComponent } from '../../shared/status-panel.component';
import { BookingActionsService } from './booking-actions.service';

const PAGE_SIZE = 10;

@Component({
  selector: 'app-requests',
  imports: [RouterLink, StatusPanelComponent, StatusBadgeComponent, ConfirmDialogComponent, MoneyPipe, LocalDateTimePipe],
  template: `
    <section aria-labelledby="req-title">
      <h1 id="req-title">Бронювання занять</h1>
      <div class="row" role="group" aria-label="Фільтр за статусом">
        <button type="button" [attr.aria-pressed]="!query().status" (click)="setStatus(undefined)">Усі</button>
        <button type="button" [attr.aria-pressed]="query().status === 'Active'" (click)="setStatus('Active')">Активні</button>
        <button type="button" [attr.aria-pressed]="query().status === 'Cancelled'" (click)="setStatus('Cancelled')">Скасовані</button>
      </div>
      @if (notice()) { <app-status-panel kind="info" [title]="notice()!" /> }
      @if (cancelError(); as e) { <app-status-panel kind="error" title="Не вдалося скасувати" [error]="e" /> }
      @switch (state().status) {
        @case ('error') { <app-status-panel kind="error" [error]="state().error" [retryable]="true" (retry)="reload()" /> }
        @default {
          @if (state().data; as page) {
            @if (page.items.length === 0) {
              <app-status-panel kind="empty" title="Бронювань із таким статусом немає" />
            } @else {
              <div class="table-wrap" [attr.aria-busy]="!!state().refreshing">
                <table>
                  <caption class="sr-only">Список бронювань</caption>
                  <thead><tr><th scope="col">ID</th><th scope="col">Заняття</th><th scope="col">Місць</th><th scope="col">Сума</th><th scope="col">Статус</th><th scope="col">Створено</th><th scope="col">Дія</th></tr></thead>
                  <tbody>
                    @for (r of page.items; track r.id) {
                      <tr>
                        <td><a [routerLink]="['/requests', r.id]">{{ r.id }}</a></td>
                        <td><a [routerLink]="['/catalog', r.resourceId]">{{ r.resourceId }}</a></td>
                        <td>{{ r.quantity }}</td>
                        <td>{{ r.totalMinor | money }}</td>
                        <td><app-status-badge [status]="r.status" /></td>
                        <td><time [attr.datetime]="r.createdAt">{{ r.createdAt | localDateTime }}</time></td>
                        <td>
                          @if (r.status === 'Active') { <button type="button" (click)="target.set(r)">Скасувати</button> }
                          @else { <span class="muted">вже скасовано</span> }
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
                <nav class="pager" aria-label="Сторінки бронювань">
                  <button type="button" [disabled]="query().page <= 1" (click)="setPage(query().page - 1)">← Попередня</button>
                  <span>Сторінка {{ query().page }} з {{ totalPages() }}</span>
                  <button type="button" [disabled]="query().page >= totalPages()" (click)="setPage(query().page + 1)">Наступна →</button>
                </nav>
              </div>
            }
          } @else { <app-status-panel kind="loading" /> }
        }
      }
      <app-confirm-dialog [open]="!!target()" title="Скасувати бронювання?" confirmLabel="Так, скасувати" cancelLabel="Ні" [busy]="busy()" (confirmed)="confirmCancel()" (cancelled)="target.set(null)">
        <p>Заявка {{ target()?.id }}: {{ target()?.quantity }} місць. Залишок поверне API один раз.</p>
      </app-confirm-dialog>
    </section>
  `,
})
export class RequestsComponent {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly sync = inject(DataSyncService);
  private readonly actions = inject(BookingActionsService);
  private readonly tick = signal(0);
  protected readonly target = signal<BookingRequest | null>(null);
  protected readonly busy = signal(false);
  protected readonly notice = signal<string | null>(null);
  protected readonly cancelError = signal<AppError | null>(null);

  protected readonly query = toSignal(
    this.route.queryParamMap.pipe(
      map((p) => {
        const s = p.get('status');
        const page = Number(p.get('page') ?? '1');
        return {
          status: s === 'Active' || s === 'Cancelled' ? (s as RequestStatus) : undefined,
          page: Number.isSafeInteger(page) && page >= 1 ? page : 1,
        };
      }),
    ),
    { initialValue: { status: undefined as RequestStatus | undefined, page: 1 } },
  );

  protected readonly state = toSignal(
    combineLatest([toObservable(this.query), toObservable(this.sync.revision), toObservable(this.tick)]).pipe(
      switchMap(([q]) => toLoadState(this.api.getRequests({ ...q, pageSize: PAGE_SIZE }))),
      keepPreviousData(),
    ),
    { initialValue: LOADING },
  );
  protected readonly totalPages = computed(() => Math.max(1, Math.ceil((this.state().data?.total ?? 0) / PAGE_SIZE)));

  protected setStatus(status: RequestStatus | undefined): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: status ? { status } : {} });
  }
  protected setPage(page: number): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { ...(this.query().status ? { status: this.query().status } : {}), page } });
  }
  protected reload(): void {
    this.tick.update((v) => v + 1);
  }

  protected confirmCancel(): void {
    const request = this.target();
    if (!request) return;
    this.busy.set(true);
    this.cancelError.set(null);
    this.actions.cancel(request).subscribe({
      next: ({ request: r, alreadyCancelled }) => {
        this.notice.set(alreadyCancelled ? `Заявка ${r.id} вже була скасована — залишок повторно не збільшено.` : `Заявку ${r.id} скасовано, ${r.quantity} місць повернуто API.`);
        this.busy.set(false);
        this.target.set(null);
      },
      error: (e: unknown) => {
        this.cancelError.set(toAppError(e));
        this.busy.set(false);
        this.target.set(null);
      },
    });
  }
}

import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { combineLatest, switchMap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { DataSyncService } from '../../core/data-sync.service';
import { DemoRoleService } from '../../core/demo-role.service';
import { formatUtc } from '../../core/domain';
import { toLoadState, LOADING } from '../../core/load-state';
import type { AppError } from '../../core/models';
import { SelectionService } from '../../core/selection.service';
import { AvailabilityBadgeComponent, DifficultyBadgeComponent } from '../../shared/badges.component';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog.component';
import { LocalDateTimePipe, MoneyPipe } from '../../shared/pipes';
import { StatusPanelComponent } from '../../shared/status-panel.component';
import { NotFoundComponent } from '../not-found.component';
import { toAppError } from '../../core/app-error';

@Component({
  selector: 'app-resource-detail',
  imports: [RouterLink, StatusPanelComponent, DifficultyBadgeComponent, AvailabilityBadgeComponent, MoneyPipe, LocalDateTimePipe, ConfirmDialogComponent, NotFoundComponent],
  template: `
    @switch (state().status) {
      @case ('loading') { <app-status-panel kind="loading" title="Завантаження заняття…" /> }
      @case ('error') {
        @if (state().error?.status === 404) {
          <app-not-found [what]="'Заняття з ID «' + resourceId() + '» не знайдено'" />
        } @else {
          <app-status-panel kind="error" title="Тимчасова помилка API" [error]="state().error" [retryable]="true" (retry)="reload()" />
        }
      }
      @case ('success') {
        @if (state().data; as r) {
          <article aria-labelledby="detail-title">
            <p><a routerLink="/catalog">← До каталогу</a></p>
            <h1 id="detail-title">{{ r.title }}</h1>
            @if (!r.isActive) {
              <app-status-panel kind="info" title="Заняття архівовано"><p>Історія заявок збережена, але нове бронювання неможливе.</p></app-status-panel>
            }
            <p class="card__badges"><app-difficulty-badge [value]="r.details.difficulty" /> <app-availability-badge [available]="r.available" /></p>
            <dl class="details">
              <dt>Вид творчості</dt><dd>{{ categoryName() ?? r.categoryId }}</dd>
              <dt>Початок</dt><dd><time [attr.datetime]="r.details.startsAt">{{ r.details.startsAt | localDateTime }}</time> <small class="muted">({{ utc(r.details.startsAt) }})</small></dd>
              <dt>Ціна за місце учасника</dt><dd>{{ r.priceMinor | money }}</dd>
              <dt>Вільних місць</dt><dd data-testid="detail-available">{{ r.available }}</dd>
              <dt>Опис</dt><dd>{{ r.description || '—' }}</dd>
              <dt>Теги</dt><dd>{{ r.tags.length ? '#' + r.tags.join(' #') : 'немає' }}</dd>
              <dt>ID / версія</dt><dd><code>{{ r.id }}</code> / v{{ r.version }}</dd>
            </dl>
            <div class="row">
              <button type="button" class="primary" [disabled]="!r.isActive || r.available === 0" (click)="book(r.id)">Забронювати місця</button>
              @if (r.isActive && r.available === 0) { <span class="muted">Місць немає — бронювання недоступне.</span> }
              <button type="button" [attr.aria-pressed]="selection.ids().includes(r.id)" (click)="selection.toggle(r.id)">
                {{ selection.ids().includes(r.id) ? '★ В обраному' : '☆ До обраного' }}
              </button>
              @if (role.isEditor()) {
                <a class="button" [routerLink]="['/admin/resources', r.id, 'edit']">Редагувати</a>
                @if (r.isActive) { <button type="button" class="danger" (click)="confirmOpen.set(true)">Архівувати</button> }
              }
            </div>
            @if (archiveError(); as e) {
              <app-status-panel kind="error" [title]="e.code === 'ACTIVE_REQUESTS' ? 'Архівування заборонене' : 'Не вдалося архівувати'" [error]="e">
                @if (e.code === 'ACTIVE_REQUESTS') { <p>На це заняття є активні бронювання. Спершу скасуйте їх — історія при цьому збережеться.</p> }
              </app-status-panel>
            }
            <app-confirm-dialog [open]="confirmOpen()" title="Архівувати заняття?" confirmLabel="Архівувати" [busy]="archiving()" (confirmed)="archive(r.id)" (cancelled)="confirmOpen.set(false)">
              <p>Заняття зникне з каталогу, але залишиться в історії заявок.</p>
            </app-confirm-dialog>
          </article>
        }
      }
    }
  `,
})
export class ResourceDetailComponent {
  /** Route parameter через withComponentInputBinding. */
  readonly resourceId = input.required<string>();
  private readonly api = inject(ApiService);
  private readonly sync = inject(DataSyncService);
  private readonly router = inject(Router);
  protected readonly role = inject(DemoRoleService);
  protected readonly selection = inject(SelectionService);
  private readonly reloadTick = signal(0);
  protected readonly confirmOpen = signal(false);
  protected readonly archiving = signal(false);
  protected readonly archiveError = signal<AppError | null>(null);
  private readonly categories = toSignal(this.api.getCategories(), { initialValue: [] });

  protected readonly state = toSignal(
    combineLatest([toObservable(this.resourceId), toObservable(this.sync.revision), toObservable(this.reloadTick)]).pipe(
      switchMap(([id]) => toLoadState(this.api.getResource(id))),
    ),
    { initialValue: LOADING },
  );
  protected readonly categoryName = computed(() => this.categories().find((c) => c.id === this.state().data?.categoryId)?.name);

  protected utc = formatUtc;

  protected reload(): void {
    this.reloadTick.update((v) => v + 1);
  }

  protected book(id: string): void {
    void this.router.navigate(['/catalog', id, 'book']);
  }

  protected archive(id: string): void {
    this.archiving.set(true);
    this.archiveError.set(null);
    this.api.archiveResource(id).subscribe({
      next: () => {
        this.archiving.set(false);
        this.confirmOpen.set(false);
        this.sync.notifyChanged();
      },
      error: (e: unknown) => {
        this.archiving.set(false);
        this.confirmOpen.set(false);
        this.archiveError.set(toAppError(e));
      },
    });
  }
}

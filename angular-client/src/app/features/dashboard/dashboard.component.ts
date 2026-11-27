import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { combineLatest, switchMap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { DataSyncService } from '../../core/data-sync.service';
import { DemoRoleService } from '../../core/demo-role.service';
import { toLoadState, LOADING } from '../../core/load-state';
import { SelectionService } from '../../core/selection.service';
import { StatusBadgeComponent } from '../../shared/badges.component';
import { LocalDateTimePipe, MoneyPipe } from '../../shared/pipes';
import { ResourceCardComponent } from '../../shared/resource-card.component';
import { StatusPanelComponent } from '../../shared/status-panel.component';

/** Елемент «Обраного»: DTO читається з API за ID із SelectionService. */
@Component({
  selector: 'app-selected-item',
  imports: [ResourceCardComponent, StatusPanelComponent],
  template: `
    @switch (state().status) {
      @case ('success') {
        <app-resource-card [resource]="state().data!" [selected]="true" (toggleSelected)="selection.remove($event)" />
      }
      @case ('error') {
        <app-status-panel kind="info" [title]="id() + ': ' + state().error?.message">
          <button type="button" (click)="selection.remove(id())">Прибрати з обраного</button>
        </app-status-panel>
      }
      @default { <app-status-panel kind="loading" /> }
    }
  `,
})
export class SelectedItemComponent {
  readonly id = input.required<string>();
  protected readonly selection = inject(SelectionService);
  private readonly api = inject(ApiService);
  private readonly sync = inject(DataSyncService);
  protected readonly state = toSignal(
    combineLatest([toObservable(this.id), toObservable(this.sync.revision)]).pipe(switchMap(([id]) => toLoadState(this.api.getResource(id)))),
    { initialValue: LOADING },
  );
}

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, StatusPanelComponent, StatusBadgeComponent, MoneyPipe, LocalDateTimePipe, SelectedItemComponent],
  template: `
    <section aria-labelledby="dash-title">
      <h1 id="dash-title">Огляд майстерні</h1>
      @switch (summary().status) {
        @case ('error') { <app-status-panel kind="error" [error]="summary().error" [retryable]="true" (retry)="tick.set(tick() + 1)" /> }
        @case ('success') {
          @if (summary().data; as s) {
            <dl class="stats">
              <div><dt>Активних занять</dt><dd data-testid="sum-active">{{ s.activeResourceCount }} / {{ s.resourceCount }}</dd></div>
              <div><dt>Вільних місць</dt><dd data-testid="sum-available">{{ s.availableUnits }}</dd></div>
              <div><dt>Активних бронювань</dt><dd>{{ s.activeRequestCount }}</dd></div>
              <div><dt>Скасованих</dt><dd>{{ s.cancelledRequestCount }}</dd></div>
              <div><dt>Зарезервовано місць</dt><dd>{{ s.reservedUnits }}</dd></div>
              <div><dt>Сума активних</dt><dd>{{ s.activeAmountMinor | money }}</dd></div>
            </dl>
          }
        }
        @default { <app-status-panel kind="loading" /> }
      }

      <div class="panel">
        <h2>Предметний запит</h2>
        <p>Заняття виду творчості обраної складності в діапазоні UTC-дат із місцями для N осіб, за часом початку.</p>
        <a class="button primary" routerLink="/catalog" [queryParams]="preset">Показати: Кераміка, початковий рівень, ≥2 місць, грудень 2026</a>
      </div>

      <h2>Обране ({{ selection.count() }})</h2>
      @if (selection.count() === 0) {
        <app-status-panel kind="empty" title="Ще нічого не обрано"><p>Додайте заняття зірочкою в <a routerLink="/catalog">каталозі</a>.</p></app-status-panel>
      } @else {
        <ul class="grid">
          @for (id of selection.ids(); track id) { <li><app-selected-item [id]="id" /></li> }
        </ul>
      }

      <h2>Останні бронювання</h2>
      @switch (latest().status) {
        @case ('error') { <app-status-panel kind="error" [error]="latest().error" [retryable]="true" (retry)="tick.set(tick() + 1)" /> }
        @case ('success') {
          @if (latest().data!.items.length === 0) { <app-status-panel kind="empty" title="Бронювань немає" /> }
          @else {
            <ul class="list">
              @for (r of latest().data!.items; track r.id) {
                <li><a [routerLink]="['/requests', r.id]">{{ r.id }}</a> · {{ r.resourceId }} · {{ r.quantity }} місць · {{ r.totalMinor | money }} · <app-status-badge [status]="r.status" /> · {{ r.createdAt | localDateTime }}</li>
              }
            </ul>
          }
        }
        @default { <app-status-panel kind="loading" /> }
      }

      @if (role.isEditor()) {
        <div class="panel">
          <h2>Демо-інструменти</h2>
          <button type="button" class="danger" [disabled]="resetting()" (click)="reset()">Скинути дані API до seed (POST /_demo/reset)</button>
          @if (resetDone()) { <p role="status">Дані відновлено. Усі екрани перечитано.</p> }
        </div>
      }
    </section>
  `,
})
export class DashboardComponent {
  private readonly api = inject(ApiService);
  private readonly sync = inject(DataSyncService);
  protected readonly selection = inject(SelectionService);
  protected readonly role = inject(DemoRoleService);
  protected readonly tick = signal(0);
  protected readonly resetting = signal(false);
  protected readonly resetDone = signal(false);
  protected readonly preset = { categoryId: 'cat-01', difficulty: 'Beginner', seats: 2, dateFrom: '2026-12-01', dateTo: '2026-12-31', sort: 'dateAsc' };

  private readonly trigger$ = combineLatest([toObservable(this.sync.revision), toObservable(this.tick)]);
  protected readonly summary = toSignal(this.trigger$.pipe(switchMap(() => toLoadState(this.api.getSummary()))), { initialValue: LOADING });
  protected readonly latest = toSignal(this.trigger$.pipe(switchMap(() => toLoadState(this.api.getRequests({ page: 1, pageSize: 5 })))), { initialValue: LOADING });
  protected readonly hasSelection = computed(() => this.selection.count() > 0);

  protected reset(): void {
    this.resetting.set(true);
    this.api.resetDemo().subscribe({
      next: () => {
        this.resetting.set(false);
        this.resetDone.set(true);
        this.api.resetCategoriesCache();
        this.sync.notifyChanged();
      },
      error: () => this.resetting.set(false),
    });
  }
}

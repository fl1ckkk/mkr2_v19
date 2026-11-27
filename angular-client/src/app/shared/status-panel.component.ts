import { Component, computed, input, output } from '@angular/core';
import type { AppError } from '../core/models';

/**
 * Повторно використовувана панель стану. Тип передається через input, додаткова розмітка — через ng-content.
 * ng-content (проєктований вміст) — це розмітка, яку надає батько (пояснення, кнопки);
 * input — дані, які компонент сам відображає за своїм шаблоном.
 * Важливо: <ng-content> лише ОДИН і поза @switch — Angular проєктує вміст в одне місце шаблону,
 * тому слот в кількох гілках умов «губить» вміст у частині станів.
 */
@Component({
  selector: 'app-status-panel',
  template: `
    <div class="status" [class]="'status status--' + kind()" [attr.role]="kind() === 'error' ? 'alert' : 'status'" [attr.aria-live]="kind() === 'loading' ? 'polite' : null">
      <strong><span aria-hidden="true">{{ icon() }}</span> {{ heading() }}</strong>
      @if (kind() === 'error' && error(); as e) {
        <p>{{ e.message }} <small>(HTTP {{ e.status }}, {{ e.code }})</small></p>
      }
      <ng-content />
      @if (kind() === 'error' && retryable()) {
        <button type="button" (click)="retry.emit()">Повторити читання</button>
      }
    </div>
  `,
})
export class StatusPanelComponent {
  readonly kind = input.required<'loading' | 'empty' | 'error' | 'info'>();
  readonly title = input<string>('');
  readonly error = input<AppError | undefined>(undefined);
  readonly retryable = input(false);
  readonly retry = output<void>();

  protected readonly icon = computed(() => ({ loading: '⏳', empty: '∅', error: '⚠', info: 'ℹ' })[this.kind()]);
  protected readonly heading = computed(() => this.title() || (this.kind() === 'loading' ? 'Завантаження…' : this.kind() === 'error' ? 'Помилка' : ''));
}

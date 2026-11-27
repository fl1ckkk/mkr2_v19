import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AvailabilityBadgeComponent, DifficultyBadgeComponent } from './badges.component';
import { LocalDateTimePipe, MoneyPipe } from './pipes';
import type { Resource } from '../core/models';

/**
 * Картка творчого заняття. Отримує DTO через input і повідомляє про дію через output —
 * сама НЕ змінює ні resource, ні добірку (батько вирішує, що робити).
 */
@Component({
  selector: 'app-resource-card',
  imports: [RouterLink, DifficultyBadgeComponent, AvailabilityBadgeComponent, MoneyPipe, LocalDateTimePipe],
  template: `
    <article class="card" [class.card--archived]="!resource().isActive" [attr.aria-labelledby]="'res-title-' + resource().id">
      <header class="card__head">
        <h3 [id]="'res-title-' + resource().id"><a [routerLink]="['/catalog', resource().id]">{{ resource().title }}</a></h3>
        @if (!resource().isActive) { <span class="badge badge--muted">Архівовано</span> }
      </header>
      <dl class="card__meta">
        @if (categoryName()) { <dt>Вид творчості</dt><dd>{{ categoryName() }}</dd> }
        <dt>Початок</dt>
        <dd><time [attr.datetime]="resource().details.startsAt">{{ resource().details.startsAt | localDateTime }}</time></dd>
        <dt>Ціна за місце</dt>
        <dd>{{ resource().priceMinor | money }}</dd>
      </dl>
      <p class="card__badges">
        <app-difficulty-badge [value]="resource().details.difficulty" />
        <app-availability-badge [available]="resource().available" />
      </p>
      @if (resource().tags.length) {
        <ul class="tags" aria-label="Теги">
          @for (tag of resource().tags; track tag) { <li>#{{ tag }}</li> }
        </ul>
      }
      <div class="card__actions">
        <button type="button" [attr.aria-pressed]="selected()" (click)="toggleSelected.emit(resource().id)">
          {{ selected() ? '★ В обраному' : '☆ До обраного' }}
        </button>
        <ng-content select="[cardActions]" />
      </div>
    </article>
  `,
})
export class ResourceCardComponent {
  readonly resource = input.required<Resource>();
  readonly categoryName = input<string | undefined>(undefined);
  readonly selected = input(false);
  readonly toggleSelected = output<string>();
}

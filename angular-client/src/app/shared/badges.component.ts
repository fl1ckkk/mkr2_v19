import { Component, input } from '@angular/core';
import { DifficultyLabelPipe } from './pipes';
import type { Difficulty, RequestStatus } from '../core/models';

@Component({
  selector: 'app-status-badge',
  template: `
    @switch (status()) {
      @case ('Active') { <span class="badge badge--ok"><span aria-hidden="true">● </span>Активне</span> }
      @case ('Cancelled') { <span class="badge badge--muted"><span aria-hidden="true">⊘ </span>Скасоване</span> }
    }
  `,
})
export class StatusBadgeComponent {
  readonly status = input.required<RequestStatus>();
}

@Component({
  selector: 'app-difficulty-badge',
  imports: [DifficultyLabelPipe],
  template: `<span class="badge" [class]="'badge badge--' + value().toLowerCase()" [title]="value()">Складність: {{ value() | difficultyLabel }}</span>`,
})
export class DifficultyBadgeComponent {
  readonly value = input.required<Difficulty>();
}

@Component({
  selector: 'app-availability-badge',
  template: `
    <span class="badge" [class.badge--avail-none]="available() === 0" [class.badge--avail-low]="available() > 0 && available() <= 2" [class.badge--avail-ok]="available() > 2">
      @if (available() === 0) { <span aria-hidden="true">⛔ </span>Місць немає }
      @else if (available() <= 2) { <span aria-hidden="true">⚠ </span>Мало: {{ available() }} місць }
      @else { <span aria-hidden="true">✓ </span>Вільно: {{ available() }} місць }
    </span>
  `,
})
export class AvailabilityBadgeComponent {
  readonly available = input.required<number>();
}

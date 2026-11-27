import { Component, ElementRef, effect, input, output, viewChild } from '@angular/core';

/**
 * Доступний діалог підтвердження на <dialog>. Відкриття керується input open;
 * DOM-елемент береться через viewChild, тому доступний лише після створення view (effect).
 */
@Component({
  selector: 'app-confirm-dialog',
  template: `
    <dialog #dlg class="dialog" aria-labelledby="dlg-title" (cancel)="$event.preventDefault(); cancelled.emit()">
      <h2 id="dlg-title">{{ title() }}</h2>
      <ng-content />
      <div class="row">
        <button #cancelBtn type="button" (click)="cancelled.emit()" [disabled]="busy()">{{ cancelLabel() }}</button>
        <button type="button" class="primary" (click)="confirmed.emit()" [disabled]="busy()" [attr.aria-busy]="busy()">
          {{ busy() ? 'Виконується…' : confirmLabel() }}
        </button>
      </div>
    </dialog>
  `,
})
export class ConfirmDialogComponent {
  readonly open = input(false);
  readonly title = input.required<string>();
  readonly confirmLabel = input('Підтвердити');
  readonly cancelLabel = input('Скасувати');
  readonly busy = input(false);
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');
  private readonly cancelBtn = viewChild.required<ElementRef<HTMLButtonElement>>('cancelBtn');

  constructor() {
    effect(() => {
      const el = this.dialog().nativeElement;
      if (this.open() && !el.open) {
        if (typeof el.showModal === 'function') el.showModal();
        else el.setAttribute('open', '');
        this.cancelBtn().nativeElement.focus();
      } else if (!this.open() && el.open) {
        if (typeof el.close === 'function') el.close();
        else el.removeAttribute('open');
      }
    });
  }
}

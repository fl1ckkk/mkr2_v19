import { Directive, ElementRef, inject } from '@angular/core';

/**
 * Attribute directive для <form>: після submit переводить фокус на перший невалідний control.
 * Звертаємося до DOM лише в обробнику події — елементи вже створені; підписка на подію
 * знімається Angular разом із host-елементом.
 */
@Directive({
  selector: 'form[appFocusFirstInvalid]',
  host: { '(submit)': 'focusLater()' },
})
export class FocusFirstInvalidDirective {
  private readonly host = inject<ElementRef<HTMLFormElement>>(ElementRef);

  focusLater(): void {
    // Після submit Angular спершу позначає controls touched і оновлює класи/атрибути.
    queueMicrotask(() => this.focusFirst());
  }

  focusFirst(): void {
    const target = this.host.nativeElement.querySelector<HTMLElement>(
      'input.ng-invalid, select.ng-invalid, textarea.ng-invalid, [aria-invalid="true"]',
    );
    target?.focus();
  }
}

import { Component, input } from '@angular/core';

/** Повідомлення біля поля; id пов'язується з control через aria-describedby. */
@Component({
  selector: 'app-field-error',
  template: `
    @if (message()) {
      <p class="field-error" [id]="fieldId()" role="alert"><span aria-hidden="true">✖ </span>{{ message() }}</p>
    }
  `,
})
export class FieldErrorComponent {
  readonly fieldId = input.required<string>();
  readonly message = input<string | null | undefined>(null);
}

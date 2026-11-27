import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Контрольований 404: для невідомого URL і для невідомого ID від API. */
@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <section class="status status--empty" role="alert" aria-labelledby="nf-title">
      <h1 id="nf-title">404 — {{ what() }}</h1>
      <p>Перевірте адресу або поверніться до каталогу.</p>
      <p class="row"><a routerLink="/catalog">До каталогу занять</a> <a routerLink="/">На головну</a></p>
    </section>
  `,
})
export class NotFoundComponent {
  // transform: withComponentInputBinding передає undefined для відсутніх route-даних — підставляємо типовий текст.
  readonly what = input('сторінку не знайдено', { transform: (v: string | undefined) => v ?? 'сторінку не знайдено' });
}

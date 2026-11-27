import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, NavigationError, NavigationStart, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { DemoRoleService } from './core/demo-role.service';
import { SelectionService } from './core/selection.service';
import type { DemoRole } from './core/models';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="app">
      <a class="skip" href="#main">Перейти до вмісту</a>
      <header class="topbar">
        <strong class="brand">🎨 Майстерня творчості <small>Angular</small></strong>
        <nav aria-label="Головна навігація">
          <ul>
            <li><a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Огляд</a></li>
            <li><a routerLink="/catalog" routerLinkActive="active">Каталог</a></li>
            <li><a routerLink="/requests" routerLinkActive="active">Бронювання</a></li>
            @if (role.isEditor()) { <li><a routerLink="/admin/resources/new" routerLinkActive="active">+ Нове заняття</a></li> }
          </ul>
        </nav>
        <div class="row settings">
          <span class="badge" [attr.aria-label]="'В обраному: ' + selection.count()">★ {{ selection.count() }}</span>
          <label>Демо-роль
            <select [value]="role.role()" (change)="setRole($event)">
              <option value="viewer">viewer</option>
              <option value="editor">editor</option>
            </select>
          </label>
        </div>
      </header>
      @if (navigating()) { <div class="route-progress" role="status">Завантаження розділу…</div> }
      <main id="main" tabindex="-1">
        @if (denied()) {
          <div class="status status--info" role="alert"><strong>ℹ Редактор доступний лише для демо-ролі editor.</strong> Перемкніть роль угорі (це навчальна імітація, сервер перевіряє заголовок сам).</div>
        }
        <router-outlet />
      </main>
      <footer class="muted foot">Навчальні вигадані дані · API: Starter_API, варіант 19 · Час показано в зоні браузера, фільтри дат — UTC</footer>
    </div>
  `,
})
export class App {
  protected readonly role = inject(DemoRoleService);
  protected readonly selection = inject(SelectionService);
  private readonly router = inject(Router);

  protected readonly navigating = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationStart || e instanceof NavigationEnd || e instanceof NavigationError),
      map((e) => e instanceof NavigationStart),
    ),
    { initialValue: false },
  );
  private readonly url = toSignal(this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map((e) => e.urlAfterRedirects)), { initialValue: '' });
  protected readonly denied = computed(() => this.url().includes('denied=editor'));

  protected setRole(event: Event): void {
    this.role.role.set((event.target as HTMLSelectElement).value as DemoRole);
  }
}

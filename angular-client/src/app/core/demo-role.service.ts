import { Injectable, computed, effect, signal } from '@angular/core';
import type { DemoRole } from './models';

const KEY = 'v19-angular-role';

/**
 * Навчальна демо-роль (root-сервіс, одна на застосунок).
 * Це НЕ авторизація: заголовок X-Demo-Role підробляється, сервер перевіряє його сам.
 */
@Injectable({ providedIn: 'root' })
export class DemoRoleService {
  readonly role = signal<DemoRole>(readRole());
  readonly isEditor = computed(() => this.role() === 'editor');

  constructor() {
    // Обґрунтована побічна дія: синхронізація з localStorage.
    effect(() => {
      try {
        localStorage.setItem(KEY, this.role());
      } catch {
        /* ignore */
      }
    });
  }
}

function readRole(): DemoRole {
  try {
    return localStorage.getItem(KEY) === 'editor' ? 'editor' : 'viewer';
  } catch {
    return 'viewer';
  }
}

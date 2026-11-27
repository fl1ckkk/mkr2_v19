import { Injectable, signal } from '@angular/core';

/**
 * Узгодження представлень після mutation: лічильник ревізії даних.
 * Сторінки комбінують свої параметри з revision і перечитують API після зміни.
 * DTO не дублюються в кількох сервісах — є лише HTTP-відповіді конкретних екранів.
 */
@Injectable({ providedIn: 'root' })
export class DataSyncService {
  private readonly rev = signal(0);
  readonly revision = this.rev.asReadonly();

  notifyChanged(): void {
    this.rev.update((v) => v + 1);
  }
}

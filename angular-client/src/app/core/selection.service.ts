import { Injectable, computed, effect, signal } from '@angular/core';

const KEY = 'v19-angular-selection';

/**
 * «Обране»: signal масиву ID ресурсів. providedIn: 'root' — один екземпляр, тому каталог,
 * detail і dashboard бачать ту саму добірку. Provider на рівні компонента створив би окрему
 * копію для кожного компонента, і зміни в каталозі не відбивалися б на dashboard.
 */
@Injectable({ providedIn: 'root' })
export class SelectionService {
  private readonly idsSignal = signal<readonly string[]>(readIds());
  /** Джерело істини — лише масив ID; DTO з цінами тут не зберігаються. */
  readonly ids = this.idsSignal.asReadonly();
  readonly count = computed(() => this.idsSignal().length);

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(KEY, JSON.stringify(this.idsSignal()));
      } catch {
        /* ignore */
      }
    });
  }

  has(id: string): boolean {
    return this.idsSignal().includes(id);
  }

  /** Незмінне оновлення: новий масив, тому signal бачить зміну (push у старий масив — ні). */
  toggle(id: string): void {
    this.idsSignal.update((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }

  remove(id: string): void {
    this.idsSignal.update((ids) => ids.filter((x) => x !== id));
  }
}

function readIds(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
    return Array.isArray(raw) ? [...new Set(raw.filter((x): x is string => typeof x === 'string'))] : [];
  } catch {
    return [];
  }
}

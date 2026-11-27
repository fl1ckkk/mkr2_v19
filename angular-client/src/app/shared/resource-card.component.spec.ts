import { Component, inject, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ResourceCardComponent } from './resource-card.component';
import { SelectionService } from '../core/selection.service';
import type { Resource } from '../core/models';

const resources: Resource[] = [
  { id: 'res-01', categoryId: 'cat-01', title: 'Кераміка 01', description: '', priceMinor: 0, available: 0, isActive: true, version: 1, tags: [], details: { startsAt: '2026-12-01T07:00:00.000Z', difficulty: 'Beginner' } },
  { id: 'res-02', categoryId: 'cat-01', title: 'Кераміка 02', description: '', priceMinor: 15900, available: 2, isActive: true, version: 1, tags: ['глина'], details: { startsAt: '2026-12-02T07:00:00.000Z', difficulty: 'Advanced' } },
];

/** Батьківський компонент: власник стану — SelectionService; картка лише емітить подію. */
@Component({
  imports: [ResourceCardComponent],
  template: `
    @for (r of items(); track r.id) {
      <app-resource-card [resource]="r" [selected]="selection.ids().includes(r.id)" (toggleSelected)="selection.toggle($event)" />
    }
    <p id="count">{{ selection.count() }}</p>
  `,
})
class HostComponent {
  protected readonly selection = inject(SelectionService);
  readonly items = signal(resources);
}

// A-T05: подія дочірнього компонента та оновлення батьківського стану.
describe('A-T05 ResourceCard output → стан батька', () => {
  beforeEach(() => localStorage.clear());

  it('клік «До обраного» емітить ID; батько оновлює добірку; картка не мутує input', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const snapshot = JSON.stringify(resources);
    const buttons = () => Array.from(el.querySelectorAll<HTMLButtonElement>('button[aria-pressed]'));

    buttons()[1]!.click();
    await fixture.whenStable();
    expect(TestBed.inject(SelectionService).ids()).toEqual(['res-02']);
    expect(buttons()[1]!.getAttribute('aria-pressed')).toBe('true');
    expect(buttons()[0]!.getAttribute('aria-pressed')).toBe('false');
    expect(el.querySelector('#count')?.textContent).toBe('1');
    expect(JSON.stringify(resources)).toBe(snapshot);

    // Переставляємо записи: track r.id зберігає «обраність» за правильним записом.
    fixture.componentInstance.items.set([...resources].reverse()); // незмінне оновлення масиву
    await fixture.whenStable();
    expect(buttons()[0]!.closest('article')?.textContent).toContain('Кераміка 02');
    expect(buttons()[0]!.getAttribute('aria-pressed')).toBe('true');
    expect(el.textContent).toContain('Місць немає');
    expect(el.textContent).toContain('Складність: Просунутий');
  });
});

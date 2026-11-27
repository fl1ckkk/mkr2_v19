import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { StatusPanelComponent } from './status-panel.component';
import type { AppError } from '../core/models';

@Component({
  imports: [StatusPanelComponent],
  template: `<app-status-panel [kind]="kind()" title="Т" [error]="error" [retryable]="true" (retry)="retries = retries + 1"><button id="projected">Дія батька</button></app-status-panel>`,
})
class Host {
  readonly kind = signal<'error' | 'info' | 'empty'>('error');
  error: AppError = { status: 409, code: 'ACTIVE_REQUESTS', message: 'Є активні заявки.', fields: {} };
  retries = 0;
}

// Регресійна перевірка дефекту, знайденого в ручному C09/C14: ng-content у кількох гілках @switch.
describe('StatusPanel: проєктований вміст у кожному стані', () => {
  it('кнопка батька видна і в error, і в info; retry емітить подію', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('#projected')).not.toBeNull();
    expect(el.querySelector('[role=alert]')?.textContent).toContain('ACTIVE_REQUESTS');
    (Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Повторити')) as HTMLButtonElement).click();
    expect(fixture.componentInstance.retries).toBe(1);
    fixture.componentInstance.kind.set('info');
    await fixture.whenStable();
    expect(el.querySelector('#projected')).not.toBeNull();
    expect(el.querySelector('[role=alert]')).toBeNull();
  });
});

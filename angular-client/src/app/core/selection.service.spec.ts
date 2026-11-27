import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { SelectionService } from './selection.service';
import { API_BASE_URL } from './api-config';
import { BookingComponent } from '../features/requests/booking.component';

// A-T02: computed після зміни вихідного стану.
describe('A-T02 computed: лічильник добірки і попередня вартість бронювання', () => {
  beforeEach(() => localStorage.clear());

  it('count перераховується після незмінного оновлення масиву ID', () => {
    const s = TestBed.inject(SelectionService);
    expect(s.count()).toBe(0);
    s.toggle('res-01');
    s.toggle('res-02');
    const before = s.ids();
    expect(s.count()).toBe(2);
    s.toggle('res-01');
    expect(s.count()).toBe(1);
    expect(s.ids()).toEqual(['res-02']);
    expect(s.ids()).not.toBe(before); // новий масив, а не мутація старого
  });

  it('estimate = quantity × priceMinor; зміна quantity не створює окремої копії total', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: API_BASE_URL, useValue: 'http://api.test/api' }],
    });
    const fixture = TestBed.createComponent(BookingComponent);
    fixture.componentRef.setInput('resourceId', 'res-05');
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('http://api.test/api/resources/res-05').flush({
      id: 'res-05', categoryId: 'cat-01', title: 'Кераміка 05', description: '', priceMinor: 15900, available: 5, isActive: true, version: 3, tags: [], details: { startsAt: '2026-12-05T07:00:00.000Z', difficulty: 'Intermediate' },
    });
    await fixture.whenStable();
    const c = fixture.componentInstance;
    expect(c.estimate()).toBe(15900);
    c.form.controls.quantity.setValue(4);
    expect(c.estimate()).toBe(63600);
    c.form.controls.quantity.setValue(0);
    expect(c.estimate()).toBeNull();
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('[data-testid=book-estimate]')?.textContent).toBe('—');
  });
});

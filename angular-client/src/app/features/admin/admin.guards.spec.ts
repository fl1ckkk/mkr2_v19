import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { firstValueFrom, isObservable, of } from 'rxjs';
import { API_BASE_URL } from '../../core/api-config';
import { apiInterceptor } from '../../core/api.interceptor';
import { DemoRoleService } from '../../core/demo-role.service';
import { editorGuard, resourceResolver, unsavedChangesGuard, type HasUnsavedChanges, type ResourceResolveResult } from './admin.guards';

@Component({ selector: 'app-catalog-stub', template: '<h1>catalog</h1>' })
class CatalogStub {}
@Component({ selector: 'app-editor-stub', template: '<h1>editor</h1>' })
class EditorStub {}

function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([apiInterceptor])),
      provideHttpClientTesting(),
      { provide: API_BASE_URL, useValue: 'http://api.test/api' },
      provideRouter([
        { path: 'catalog', component: CatalogStub },
        { path: 'admin/resources/new', canMatch: [editorGuard], component: EditorStub },
      ]),
    ],
  });
}

// A-T06: guard і resolver у реальних сценаріях навігації.
describe('A-T06 demo role guard, CanDeactivate і resolver', () => {
  beforeEach(() => localStorage.clear());

  it('viewer → redirect на /catalog?denied=editor; editor відкриває редактор', async () => {
    setup();
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin/resources/new');
    expect(TestBed.inject(Router).url).toBe('/catalog?denied=editor');
    TestBed.inject(DemoRoleService).role.set('editor');
    await harness.navigateByUrl('/admin/resources/new');
    expect(TestBed.inject(Router).url).toBe('/admin/resources/new');
    expect((harness.routeNativeElement as HTMLElement).textContent).toContain('editor');
  });

  it('CanDeactivate питає лише за незбережених змін і пропускає після save', async () => {
    const component: HasUnsavedChanges & { dirty: boolean; asked: number } = {
      dirty: true,
      asked: 0,
      hasUnsavedChanges() { return this.dirty; },
      confirmLeave() { this.asked++; return Promise.resolve(false); },
    };
    const run = (c: typeof component) => TestBed.runInInjectionContext(() => unsavedChangesGuard(c, null!, null!, null!));
    setup();
    expect(await run(component)).toBe(false);
    expect(component.asked).toBe(1);
    component.dirty = false; // після успішного save форма pristine
    expect(run(component)).toBe(true);
    expect(component.asked).toBe(1);
  });

  it('resolver: невідомий ID завершується контрольованим { error } зі статусом 404', async () => {
    setup();
    const route = { paramMap: new Map([['resourceId', 'res-99']]) } as never;
    const result = TestBed.runInInjectionContext(() => resourceResolver(route, null!));
    const promise = firstValueFrom(isObservable(result) ? result : of(result as ResourceResolveResult));
    TestBed.inject(HttpTestingController)
      .expectOne('http://api.test/api/resources/res-99')
      .flush({ error: { code: 'NOT_FOUND', message: 'Ресурс не знайдено.' } }, { status: 404, statusText: 'Not Found' });
    const value = (await promise) as ResourceResolveResult;
    expect('error' in value && value.error.status).toBe(404);
  });
});

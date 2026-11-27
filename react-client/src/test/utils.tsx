import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { vi } from 'vitest';
import { makeStore, type RootState } from '../app/store';
import { UiSettingsProvider } from '../app/UiSettingsContext';
import type { Resource } from '../shared/types';

export type Handler = (url: URL, request: Request) => Response | Promise<Response>;

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

/** Керований HTTP-mock: перевірки не потребують запущеного Starter_API. */
export function mockFetch(handler: Handler) {
  const calls: Request[] = [];
  const spy = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = input instanceof Request ? input : new Request(String(input), init);
    calls.push(request);
    return handler(new URL(request.url), request);
  });
  vi.stubGlobal('fetch', spy);
  return { calls, spy };
}

export function renderRoutes(routes: RouteObject[], url: string, preloaded?: Partial<RootState>) {
  const store = makeStore(preloaded);
  const router = createMemoryRouter(routes, { initialEntries: [url] });
  const utils = render(
    <Provider store={store}>
      <UiSettingsProvider>
        <RouterProvider router={router} />
      </UiSettingsProvider>
    </Provider>,
  );
  return { ...utils, store, router };
}

export function makeResource(patch: Partial<Resource> = {}): Resource {
  return {
    id: 'res-05',
    categoryId: 'cat-01',
    title: 'Творче заняття: Кераміка 05',
    description: 'Опис',
    priceMinor: 15900,
    available: 5,
    isActive: true,
    version: 3,
    tags: ['навчальний'],
    details: { startsAt: '2026-12-05T07:00:00.000Z', difficulty: 'Intermediate' },
    ...patch,
  };
}

export const categories = { items: [{ id: 'cat-01', name: 'Кераміка' }, { id: 'cat-02', name: 'Малювання' }] };

export function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

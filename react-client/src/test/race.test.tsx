import { describe, expect, it } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import { routes } from '../app/router';
import { categories, deferred, json, makeResource, mockFetch, renderRoutes } from './utils';

// R-T06: швидкий пошук і старий повільний результат.
describe('R-T06 гонка пошукових запитів', () => {
  it('повільна відповідь на «Гли» не підміняє актуальний результат «Глина»', async () => {
    const slow = deferred<Response>();
    const page = (title: string) => json({ items: [makeResource({ id: title === 'OLD' ? 'res-01' : 'res-02', title })], total: 1, page: 1, pageSize: 8 });
    const { calls } = mockFetch((url) => {
      if (url.pathname === '/api/categories') return json(categories);
      const q = url.searchParams.get('q');
      if (q === 'Гли') return slow.promise; // старий запит висить
      if (q === 'Глина') return page('NEW');
      return page('INITIAL');
    });
    const { router } = renderRoutes(routes, '/catalog');
    expect(await screen.findByText('INITIAL')).toBeInTheDocument();

    await act(() => router.navigate('/catalog?q=%D0%93%D0%BB%D0%B8', { replace: true }));
    await waitFor(() => expect(calls.some((c) => new URL(c.url).searchParams.get('q') === 'Гли')).toBe(true));
    await act(() => router.navigate('/catalog?q=%D0%93%D0%BB%D0%B8%D0%BD%D0%B0', { replace: true }));
    expect(await screen.findByText('NEW')).toBeInTheDocument();

    await act(async () => slow.resolve(page('OLD')));
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.getByText('NEW')).toBeInTheDocument();
    expect(screen.queryByText('OLD')).not.toBeInTheDocument();
  });

  it('debounce: швидке введення в межах паузи дає один HTTP-запит', async () => {
    const { calls } = mockFetch((url) => (url.pathname === '/api/categories' ? json(categories) : json({ items: [], total: 0, page: 1, pageSize: 8 })));
    const { router } = renderRoutes(routes, '/catalog');
    await screen.findByText(/Немає занять/);
    const before = calls.filter((c) => new URL(c.url).pathname === '/api/resources').length;
    for (const q of ['К', 'Ке', 'Кер', 'Кера']) await act(() => router.navigate(`/catalog?q=${encodeURIComponent(q)}`, { replace: true }));
    await waitFor(() => expect(calls.some((c) => new URL(c.url).searchParams.get('q') === 'Кера')).toBe(true));
    const resourceCalls = calls.filter((c) => new URL(c.url).pathname === '/api/resources').slice(before);
    expect(resourceCalls.map((c) => new URL(c.url).searchParams.get('q'))).toEqual(['Кера']);
  });
});

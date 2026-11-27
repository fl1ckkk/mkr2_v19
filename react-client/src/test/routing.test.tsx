import { describe, expect, it } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import { routes } from '../app/router';
import { categories, json, makeResource, mockFetch, renderRoutes } from './utils';

// R-T05: маршрут із параметром і query parameters.
describe('R-T05 маршрути: query parameters, :resourceId, 404 і 500', () => {
  it('фільтри з URL потрапляють у запит до API; некоректне page відхилено', async () => {
    const { calls } = mockFetch((url) => {
      if (url.pathname === '/api/categories') return json(categories);
      return json({ items: [makeResource({ details: { startsAt: '2026-12-05T07:00:00.000Z', difficulty: 'Advanced' } })], total: 1, page: 1, pageSize: 8 });
    });
    renderRoutes(routes, '/catalog?categoryId=cat-01&difficulty=Advanced&seats=2&dateFrom=2026-12-01&dateTo=2026-12-10&sort=dateAsc&page=abc');
    expect(await screen.findByTestId('catalog-total')).toHaveTextContent('1');
    const apiCall = calls.map((c) => new URL(c.url)).find((u) => u.pathname === '/api/resources')!;
    expect(Object.fromEntries(apiCall.searchParams)).toEqual({
      sort: 'dateAsc', page: '1', pageSize: '8', categoryId: 'cat-01', field: 'difficulty', value: 'Advanced', minAvailable: '2', dateFrom: '2026-12-01', dateTo: '2026-12-10',
    });
    expect(screen.getByLabelText('Складність')).toHaveValue('Advanced');
    expect(screen.getByText(/Номер сторінки некоректний/)).toBeInTheDocument();
  });

  it('невідомий маршрут, невідомий id і тимчасова 500 — три різні стани', async () => {
    let fail = true;
    mockFetch((url) => {
      if (url.pathname === '/api/resources/res-99') return json({ error: { code: 'NOT_FOUND', message: 'Ресурс не знайдено.' } }, 404);
      if (url.pathname === '/api/resources/res-05')
        return fail ? json({ error: { code: 'DEMO_FAILURE', message: 'Штучний збій.' } }, 500) : json(makeResource());
      if (url.pathname === '/api/categories') return json(categories);
      return json({ items: [], total: 0, page: 1, pageSize: 100 });
    });
    const { router } = renderRoutes(routes, '/no-such-page');
    expect(await screen.findByRole('heading', { name: /404 — сторінку не знайдено/ })).toBeInTheDocument();

    await act(() => router.navigate('/catalog/res-99'));
    expect(await screen.findByRole('heading', { name: /Заняття з ID «res-99» не знайдено/ })).toBeInTheDocument();

    await act(() => router.navigate('/catalog/res-05'));
    expect(await screen.findByText('Тимчасова помилка API')).toBeInTheDocument();
    fail = false;
    act(() => screen.getByRole('button', { name: 'Повторити читання' }).click());
    expect(await screen.findByRole('heading', { name: 'Творче заняття: Кераміка 05' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Тимчасова помилка API')).not.toBeInTheDocument());
  });
});

import { describe, expect, it } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { routes } from '../app/router';
import { categories, json, makeResource, mockFetch, renderRoutes } from './utils';

// R-T03: інвалідація кешу після успішної mutation — detail і dashboard узгоджуються.
describe('R-T03 RTK Query invalidation після бронювання', () => {
  it('після POST /requests перечитуються Resource і summary, available 5 → 1', async () => {
    let available = 5;
    const { calls } = mockFetch(async (url, request) => {
      if (url.pathname === '/api/categories') return json(categories);
      if (url.pathname === '/api/resources/res-05') return json(makeResource({ available }));
      if (url.pathname === '/api/summary')
        return json({ resourceCount: 24, activeResourceCount: 24, availableUnits: 200 + available, activeRequestCount: 6, cancelledRequestCount: 2, reservedUnits: 9, activeAmountMinor: 0 });
      if (url.pathname === '/api/requests' && request.method === 'POST') {
        const body = (await request.json()) as { quantity: number };
        expect(request.headers.get('Idempotency-Key')).toMatch(/^[0-9a-f-]{36}$/);
        available -= body.quantity;
        return json({ id: 'req-000009', resourceId: 'res-05', quantity: body.quantity, status: 'Active', unitPriceMinor: 15900, totalMinor: 15900 * body.quantity, customerCode: 'DEMO-019', createdAt: '2026-11-27T10:00:00.000Z' }, 201);
      }
      if (url.pathname === '/api/requests') return json({ items: [], total: 0, page: 1, pageSize: 5 });
      return json({ error: { code: 'NOT_FOUND', message: 'nf' } }, 404);
    });

    const user = userEvent.setup();
    const { router, store } = renderRoutes(routes, '/catalog/res-05/book');
    expect(await screen.findByTestId('book-available')).toHaveTextContent('5 місць');

    // Підписуємося на summary (як dashboard), щоб перевірити його інвалідацію.
    const { api } = await import('../shared/api');
    const sub = store.dispatch(api.endpoints.getSummary.initiate());
    await waitFor(() => expect(api.endpoints.getSummary.select()(store.getState()).data?.availableUnits).toBe(205));

    const qty = screen.getByLabelText(/Кількість/);
    await user.clear(qty);
    await user.type(qty, '4');
    await user.click(screen.getByRole('button', { name: 'Перевірити' }));
    expect(screen.getByTestId('book-estimate')).toHaveTextContent('636,00');
    await user.click(screen.getByRole('button', { name: 'Підтвердити бронювання' }));

    expect(await screen.findByText(/Бронювання створено/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('book-available')).toHaveTextContent('1 місць'));
    await waitFor(() => expect(api.endpoints.getSummary.select()(store.getState()).data?.availableUnits).toBe(201));
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(1);
    sub.unsubscribe();

    await act(() => router.navigate('/catalog/res-05'));
    expect(await screen.findByTestId('detail-available')).toHaveTextContent('1');
  });
});

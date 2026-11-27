import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { routes } from '../app/router';
import { categories, json, makeResource, mockFetch, renderRoutes } from './utils';

const editor = { demoRole: { role: 'editor' as const }, selection: { ids: [] } };

// R-T04: помилка форми та збереження введення (локальна + серверна + 409).
describe('R-T04 редактор заняття: помилки не стирають введення', () => {
  it('локальні межі: 6 тегів і дубль відхиляються без HTTP; значення залишаються', async () => {
    const { calls } = mockFetch((url) => (url.pathname === '/api/categories' ? json(categories) : json({}, 404)));
    const user = userEvent.setup();
    renderRoutes(routes, '/admin/resources/new', editor);
    const title = await screen.findByLabelText(/Назва/);
    await user.type(title, 'Гончарний круг');
    for (let i = 0; i < 6; i++) await user.click(screen.getByRole('button', { name: '+ Додати тег' }));
    const tagInputs = screen.getAllByLabelText(/^Тег \d$/);
    const values = ['Web', ' web ', 'глина', 'дітям', 'вечір', 'новинка'];
    for (const [i, v] of values.entries()) await user.type(tagInputs[i]!, v);
    await user.click(screen.getByRole('button', { name: 'Зберегти' }));

    expect(screen.getByText(/Не більше 5 тегів/)).toBeInTheDocument();
    expect(screen.getByText(/Дубль тегу №1/)).toBeInTheDocument();
    expect(screen.getByText(/Оберіть складність/)).toBeInTheDocument();
    expect(title).toHaveValue('Гончарний круг');
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);
  });

  it('409 VERSION_CONFLICT: показано конфлікт, чернетка й теги на місці, далі — свідоме узгодження', async () => {
    let version = 3;
    const sent: unknown[] = [];
    mockFetch(async (url, request) => {
      if (url.pathname === '/api/categories') return json(categories);
      if (url.pathname === '/api/resources/res-05' && request.method === 'GET') return json(makeResource({ version, title: version > 3 ? 'Змінено іншим' : 'Творче заняття: Кераміка 05' }));
      if (request.method === 'PATCH') {
        const body = (await request.json()) as { expectedVersion: number };
        sent.push(body);
        if (body.expectedVersion !== version) return json({ error: { code: 'VERSION_CONFLICT', message: 'Версія застаріла.' } }, 409);
        version += 1;
        return json(makeResource({ version, details: { startsAt: '2026-12-05T07:00:00.000Z', difficulty: 'Advanced' } }));
      }
      return json({}, 404);
    });
    const user = userEvent.setup();
    renderRoutes(routes, '/admin/resources/res-05/edit', editor);
    await user.click(await screen.findByLabelText('Просунутий'));
    version = 4; // інша вкладка зберегла раніше
    await user.click(screen.getByRole('button', { name: 'Зберегти' }));

    expect(await screen.findByText(/Конфлікт версій/)).toBeInTheDocument();
    expect(screen.getByLabelText('Просунутий')).toBeChecked();
    expect(screen.getByLabelText('Тег 1')).toHaveValue('навчальний');
    await user.click(await screen.findByRole('button', { name: /Залишити мої зміни поверх v4/ }));
    await user.click(screen.getByRole('button', { name: 'Зберегти' }));
    expect(await screen.findByText(/Збережено. Нова версія v5/)).toBeInTheDocument();
    expect(sent.at(-1)).toMatchObject({ expectedVersion: 4, details: { difficulty: 'Advanced' } });
    await waitFor(() => expect(screen.queryByText('● Є незбережені зміни')).not.toBeInTheDocument());
  });

  it('серверна помилка поля прив’язується до control', async () => {
    mockFetch(async (url, request) => {
      if (url.pathname === '/api/categories') return json(categories);
      if (request.method === 'POST')
        return json({ error: { code: 'VALIDATION_ERROR', message: 'Перевірте поля запиту.', fields: { 'details.startsAt': 'Потрібен ISO DateTime.' } } }, 400);
      return json({}, 404);
    });
    const user = userEvent.setup();
    renderRoutes(routes, '/admin/resources/new', editor);
    await user.type(await screen.findByLabelText(/Назва/), 'Акварель');
    await user.selectOptions(screen.getByLabelText(/Вид творчості/), 'cat-02');
    await user.type(screen.getByLabelText(/Початок/), '2026-12-10T18:30');
    await user.click(screen.getByLabelText('Початковий'));
    await user.click(screen.getByRole('button', { name: 'Зберегти' }));
    const startsAt = screen.getByLabelText(/Початок/);
    await waitFor(() => expect(startsAt).toHaveAttribute('aria-invalid', 'true'));
    expect(screen.getByText('Потрібен ISO DateTime.')).toBeInTheDocument();
    expect(screen.getByLabelText(/Назва/)).toHaveValue('Акварель');
  });
});

import { describe, expect, it } from 'vitest';
import { bookingWizardReducer, initialWizardState, type WizardState } from './bookingWizard';
import type { AppError, BookingRequest } from '../../shared/types';

const insufficient: AppError = { status: 409, code: 'INSUFFICIENT_AVAILABILITY', message: 'Недостатньо', fields: {} };
const network: AppError = { status: 'NETWORK', code: 'FETCH_ERROR', message: 'offline', fields: {} };
const created = { id: 'req-000009', quantity: 4 } as BookingRequest;

function run(state: WizardState, ...events: Parameters<typeof bookingWizardReducer>[1][]) {
  return events.reduce(bookingWizardReducer, state);
}

// R-T02: переходи useReducer майстра заявки.
describe('R-T02 майстер бронювання (useReducer)', () => {
  it('input → review → submitting → success; повторний SUBMIT під час pending ігнорується', () => {
    let s = run(initialWizardState('res-05'), { type: 'EDIT_QUANTITY', value: '4' }, { type: 'REVIEW', available: 5 });
    expect(s.step).toBe('review');
    s = bookingWizardReducer(s, { type: 'SUBMIT', newKey: 'key-1-aaaaaaaa' });
    expect(s).toMatchObject({ step: 'submitting', idempotencyKey: 'key-1-aaaaaaaa' });
    const again = bookingWizardReducer(s, { type: 'SUBMIT', newKey: 'key-2-bbbbbbbb' });
    expect(again).toBe(s);
    s = bookingWizardReducer(s, { type: 'SUCCEEDED', request: created });
    expect(s.step).toBe('success');
    expect(s.result?.id).toBe('req-000009');
  });

  it('REVIEW не пропускає кількість понад залишок і нецілі значення', () => {
    expect(run(initialWizardState('r'), { type: 'EDIT_QUANTITY', value: '6' }, { type: 'REVIEW', available: 5 }).errors.quantity).toMatch(/лише 5/);
    expect(run(initialWizardState('r'), { type: 'EDIT_QUANTITY', value: '1.5' }, { type: 'REVIEW', available: 5 }).step).toBe('input');
  });

  it('невизначена відповідь зберігає ключ для повтору; визначена 409 — звільняє, введення лишається', () => {
    const review = run(initialWizardState('r'), { type: 'EDIT_QUANTITY', value: '4' }, { type: 'REVIEW', available: 5 });
    const uncertain = run(review, { type: 'SUBMIT', newKey: 'key-A-12345678' }, { type: 'FAILED', error: network, uncertain: true });
    expect(uncertain).toMatchObject({ step: 'failed', uncertain: true, idempotencyKey: 'key-A-12345678' });
    const retry = bookingWizardReducer(uncertain, { type: 'SUBMIT', newKey: 'key-B-ignored' });
    expect(retry.idempotencyKey).toBe('key-A-12345678');

    const conflict = run(review, { type: 'SUBMIT', newKey: 'key-C-12345678' }, { type: 'FAILED', error: insufficient, uncertain: false });
    expect(conflict).toMatchObject({ step: 'failed', idempotencyKey: null, quantityText: '4' });
    const corrected = run(conflict, { type: 'EDIT_QUANTITY', value: '2' }, { type: 'REVIEW', available: 2 });
    expect(corrected.step).toBe('review');
  });

  it('зміна payload після невизначеної відповіді скидає ключ (новий намір)', () => {
    const s = run(initialWizardState('r'), { type: 'REVIEW', available: 5 }, { type: 'SUBMIT', newKey: 'key-A-12345678' }, { type: 'FAILED', error: network, uncertain: true });
    expect(bookingWizardReducer(s, { type: 'EDIT_QUANTITY', value: '2' }).idempotencyKey).toBeNull();
  });
});

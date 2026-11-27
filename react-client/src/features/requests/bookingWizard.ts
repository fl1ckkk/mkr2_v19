import { LIMITS, parseStrictInt } from '../../shared/domain';
import type { AppError, BookingRequest } from '../../shared/types';

/**
 * Майстер бронювання: введення → перевірка (review) → надсилання → результат.
 * Reducer — чиста функція: ключ ідемпотентності генерується ЗОВНІ та приходить у події SUBMIT.
 * Серверні дані (назва, ціна, available) тут не зберігаються — їх власник RTK Query.
 */
export type WizardStep = 'input' | 'review' | 'submitting' | 'success' | 'failed';

export interface WizardState {
  step: WizardStep;
  resourceId: string;
  quantityText: string;
  customerCode: string;
  errors: Partial<Record<'quantity' | 'customerCode', string>>;
  /** Один ключ на один намір; зміна payload скидає його. */
  idempotencyKey: string | null;
  result: BookingRequest | null;
  failure: AppError | null;
  /** true, якщо результат POST невідомий (мережа/5xx) — повтор лише з тим самим ключем. */
  uncertain: boolean;
}

export type WizardEvent =
  | { type: 'EDIT_QUANTITY'; value: string }
  | { type: 'EDIT_CUSTOMER'; value: string }
  | { type: 'REVIEW'; available: number }
  | { type: 'BACK' }
  | { type: 'SUBMIT'; newKey: string }
  | { type: 'SUCCEEDED'; request: BookingRequest }
  | { type: 'FAILED'; error: AppError; uncertain: boolean }
  | { type: 'RESOURCE_CHANGED'; resourceId: string };

export function initialWizardState(resourceId: string): WizardState {
  return {
    step: 'input',
    resourceId,
    quantityText: '1',
    customerCode: 'DEMO-019',
    errors: {},
    idempotencyKey: null,
    result: null,
    failure: null,
    uncertain: false,
  };
}

export function validateWizardInput(state: Pick<WizardState, 'quantityText' | 'customerCode'>, available: number) {
  const errors: WizardState['errors'] = {};
  const quantity = parseStrictInt(state.quantityText);
  if (quantity === null || quantity < 1 || quantity > LIMITS.quantityMax) errors.quantity = 'Кількість місць — ціле число від 1.';
  else if (quantity > available) errors.quantity = `Зараз вільно лише ${available} місць учасника.`;
  if (!/^[A-Za-z0-9_-]{2,40}$/.test(state.customerCode.trim()))
    errors.customerCode = 'Код учасника: 2–40 латинських літер, цифр, «-» або «_» (вигаданий).';
  return errors;
}

export function bookingWizardReducer(state: WizardState, event: WizardEvent): WizardState {
  switch (event.type) {
    case 'EDIT_QUANTITY':
      if (state.step === 'submitting') return state;
      // Новий payload = новий намір → старий ключ більше не можна використовувати.
      return { ...state, quantityText: event.value, idempotencyKey: null, uncertain: false, errors: { ...state.errors, quantity: undefined } };
    case 'EDIT_CUSTOMER':
      if (state.step === 'submitting') return state;
      return { ...state, customerCode: event.value, idempotencyKey: null, uncertain: false, errors: { ...state.errors, customerCode: undefined } };
    case 'REVIEW': {
      if (state.step !== 'input' && state.step !== 'failed') return state;
      const errors = validateWizardInput(state, event.available);
      if (Object.keys(errors).length > 0) return { ...state, step: 'input', errors };
      return { ...state, step: 'review', errors: {}, failure: null };
    }
    case 'BACK':
      if (state.step !== 'review' && state.step !== 'failed') return state;
      return { ...state, step: 'input' };
    case 'SUBMIT':
      // Захист від подвійного натискання: повторний SUBMIT під час pending ігнорується.
      if (state.step !== 'review' && !(state.step === 'failed' && state.uncertain)) return state;
      return { ...state, step: 'submitting', idempotencyKey: state.idempotencyKey ?? event.newKey, failure: null };
    case 'SUCCEEDED':
      if (state.step !== 'submitting') return state;
      return { ...state, step: 'success', result: event.request, uncertain: false };
    case 'FAILED':
      if (state.step !== 'submitting') return state;
      return {
        ...state,
        step: 'failed',
        failure: event.error,
        uncertain: event.uncertain,
        // Визначена відмова (409/400) — ключ звільняється; невизначена — зберігаємо для повтору.
        idempotencyKey: event.uncertain ? state.idempotencyKey : null,
        errors: event.error.fields.quantity ? { quantity: event.error.fields.quantity } : state.errors,
      };
    case 'RESOURCE_CHANGED':
      return initialWizardState(event.resourceId);
  }
}

import { useEffect, useReducer, useRef } from 'react';
import { Link, useParams } from 'react-router';
import { useCreateRequestMutation, useGetResourceQuery } from '../../shared/api';
import { estimateTotalMinor, formatDateTime, formatMinor, isUncertainOutcome, parseStrictInt, toAppError } from '../../shared/domain';
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle';
import { DifficultyBadge } from '../../shared/ui/Badges';
import { FieldError } from '../../shared/ui/FieldError';
import { StatusPanel } from '../../shared/ui/StatusPanel';
import { NotFoundPanel } from '../../app/NotFoundPage';
import { bookingWizardReducer, initialWizardState } from './bookingWizard';

const STEP_TITLES = { input: '1. Введення', review: '2. Підтвердження', submitting: '3. Надсилання', success: '4. Результат', failed: '4. Результат' } as const;

export function BookingPage() {
  const { resourceId = '' } = useParams();
  useDocumentTitle('Бронювання заняття');
  const { data: resource, isLoading, isError, error, refetch, isFetching } = useGetResourceQuery(resourceId);
  const [state, dispatch] = useReducer(bookingWizardReducer, resourceId, initialWizardState);
  const [createRequest] = useCreateRequestMutation();
  const quantityRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  // Інший Resource за тим самим компонентом → майстер починається спочатку (нова чернетка).
  useEffect(() => {
    if (state.resourceId !== resourceId) dispatch({ type: 'RESOURCE_CHANGED', resourceId });
  }, [resourceId, state.resourceId]);

  // Фокус на першому проблемному полі після невдалої перевірки чи 409.
  useEffect(() => {
    if (state.errors.quantity && state.step !== 'submitting') quantityRef.current?.focus();
  }, [state.errors.quantity, state.step]);
  useEffect(() => {
    if (state.step === 'success' || state.step === 'failed') resultRef.current?.focus();
  }, [state.step]);

  if (isLoading) return <StatusPanel kind="loading" label="Завантаження заняття…" />;
  if (isError) {
    const appError = toAppError(error);
    if (appError.status === 404) return <NotFoundPanel what={`Заняття «${resourceId}» не знайдено`} />;
    return <StatusPanel kind="error" error={appError} onRetry={refetch} />;
  }
  if (!resource) return null;

  const quantity = parseStrictInt(state.quantityText);
  // Попередня сума — чисте обчислення під час render; остаточну поверне API.
  const estimate = quantity === null ? null : estimateTotalMinor(quantity, resource.priceMinor);

  const submit = async () => {
    if (state.step === 'submitting') return;
    const key = state.idempotencyKey ?? crypto.randomUUID();
    dispatch({ type: 'SUBMIT', newKey: key });
    try {
      const request = await createRequest({
        idempotencyKey: key,
        body: { resourceId: resource.id, quantity: quantity ?? 0, customerCode: state.customerCode.trim() },
      }).unwrap();
      dispatch({ type: 'SUCCEEDED', request });
    } catch (e) {
      const appError = toAppError(e);
      dispatch({ type: 'FAILED', error: appError, uncertain: isUncertainOutcome(appError) });
    }
  };

  if (!resource.isActive)
    return (
      <StatusPanel kind="info" title="Заняття архівовано — бронювання неможливе">
        <Link to={`/catalog/${resource.id}`}>Повернутися до заняття</Link>
      </StatusPanel>
    );

  const editable = state.step === 'input' || (state.step === 'failed' && !state.uncertain);

  return (
    <section aria-labelledby="book-title">
      <p>
        <Link to={`/catalog/${resource.id}`}>← До заняття</Link>
      </p>
      <h1 id="book-title">Бронювання заняття</h1>
      <ol className="steps" aria-label="Кроки майстра">
        {(['input', 'review', 'submitting', 'success'] as const).map((step) => (
          <li key={step} aria-current={state.step === step || (step === 'success' && state.step === 'failed') ? 'step' : undefined}>
            {STEP_TITLES[step]}
          </li>
        ))}
      </ol>

      <div className="panel">
        <h2>{resource.title}</h2>
        <p>
          <DifficultyBadge value={resource.details.difficulty} /> · {formatDateTime(resource.details.startsAt)}
        </p>
        <dl className="details">
          <dt>Вільно зараз{isFetching ? ' (оновлення…)' : ''}</dt>
          <dd data-testid="book-available">{resource.available} місць учасника</dd>
          <dt>Ціна за місце</dt>
          <dd>{formatMinor(resource.priceMinor)}</dd>
        </dl>
      </div>

      <form
        className="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (state.step === 'review') void submit();
          else dispatch({ type: 'REVIEW', available: resource.available });
        }}
      >
        <div className="field">
          <label htmlFor="b-qty">Кількість (місце учасника)</label>
          <input
            id="b-qty"
            ref={quantityRef}
            type="number"
            min={1}
            max={resource.available}
            step={1}
            inputMode="numeric"
            value={state.quantityText}
            readOnly={!editable}
            aria-invalid={Boolean(state.errors.quantity)}
            aria-describedby="b-qty-err"
            onChange={(e) => dispatch({ type: 'EDIT_QUANTITY', value: e.target.value })}
          />
          <FieldError id="b-qty-err" message={state.errors.quantity} />
        </div>
        <div className="field">
          <label htmlFor="b-code">Код учасника (вигаданий)</label>
          <input
            id="b-code"
            value={state.customerCode}
            readOnly={!editable}
            aria-invalid={Boolean(state.errors.customerCode)}
            aria-describedby="b-code-err"
            onChange={(e) => dispatch({ type: 'EDIT_CUSTOMER', value: e.target.value })}
          />
          <FieldError id="b-code-err" message={state.errors.customerCode} />
        </div>
        <p>
          Попередня сума: <strong data-testid="book-estimate">{estimate === null ? '—' : formatMinor(estimate)}</strong>{' '}
          <small className="muted">(остаточну суму фіксує API)</small>
        </p>

        {state.step === 'review' && (
          <StatusPanel kind="info" title="Перевірте бронювання">
            <p>
              {quantity} × {formatMinor(resource.priceMinor)} = {estimate === null ? '—' : formatMinor(estimate)} · {resource.title}
            </p>
          </StatusPanel>
        )}

        <div className="row">
          {state.step === 'input' || (state.step === 'failed' && !state.uncertain) ? (
            <button type="submit" className="primary">
              Перевірити
            </button>
          ) : null}
          {state.step === 'review' && (
            <>
              <button type="button" onClick={() => dispatch({ type: 'BACK' })}>
                Змінити
              </button>
              <button type="submit" className="primary">
                Підтвердити бронювання
              </button>
            </>
          )}
          {state.step === 'submitting' && (
            <button type="button" className="primary" disabled aria-busy="true">
              Надсилання…
            </button>
          )}
        </div>
      </form>

      <div ref={resultRef} tabIndex={-1} aria-live="assertive">
        {state.step === 'success' && state.result && (
          <StatusPanel kind="info" title="Бронювання створено">
            <p>
              Заявка <code>{state.result.id}</code>: {state.result.quantity} місць, сума {formatMinor(state.result.totalMinor)} (зафіксовано API).
            </p>
            <p className="row">
              <Link to={`/requests/${state.result.id}`}>Відкрити заявку</Link>
              <Link to="/requests">Усі бронювання</Link>
            </p>
          </StatusPanel>
        )}
        {state.step === 'failed' && state.failure && (
          <>
            {state.failure.code === 'INSUFFICIENT_AVAILABILITY' ? (
              <StatusPanel
                kind="error"
                title="Недостатньо вільних місць"
                error={{ ...state.failure, message: `Поки ви заповнювали форму, залишок змінився. Зараз вільно: ${resource.available}. Ваше введення збережено — скоригуйте кількість і підтвердіть ще раз.` }}
              />
            ) : (
              <StatusPanel kind="error" title={state.uncertain ? 'Результат невідомий' : 'Бронювання не створено'} error={state.failure} />
            )}
            {state.uncertain && (
              <div className="row">
                <button type="button" className="primary" onClick={() => void submit()}>
                  Повторити з тим самим ключем
                </button>
                <small className="muted">Повтор безпечний: API не створить другу заявку з тим самим Idempotency-Key.</small>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

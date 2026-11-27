import { Link, useParams } from 'react-router';
import { useGetRequestQuery, useGetResourceQuery } from '../../shared/api';
import { formatDateTime, formatMinor, formatUtc, toAppError } from '../../shared/domain';
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle';
import { StatusBadge } from '../../shared/ui/Badges';
import { ConfirmDialog } from '../../shared/ui/ConfirmDialog';
import { StatusPanel } from '../../shared/ui/StatusPanel';
import { NotFoundPanel } from '../../app/NotFoundPage';
import { useCancelRequest } from './useCancelRequest';

export function RequestDetailPage() {
  const { requestId = '' } = useParams();
  useDocumentTitle(`Бронювання ${requestId}`);
  const { data: request, isLoading, isError, error, refetch } = useGetRequestQuery(requestId);
  const { data: resource } = useGetResourceQuery(request?.resourceId ?? '', { skip: !request });
  const cancel = useCancelRequest();

  if (isLoading) return <StatusPanel kind="loading" />;
  if (isError) {
    const e = toAppError(error);
    if (e.status === 404) return <NotFoundPanel what={`Бронювання «${requestId}» не знайдено`} />;
    return <StatusPanel kind="error" error={e} onRetry={refetch} />;
  }
  if (!request) return null;

  return (
    <article aria-labelledby="rd-title">
      <p><Link to="/requests">← До бронювань</Link></p>
      <h1 id="rd-title">Бронювання {request.id}</h1>
      <p><StatusBadge status={request.status} /></p>
      <dl className="details">
        <dt>Заняття</dt>
        <dd><Link to={`/catalog/${request.resourceId}`}>{resource?.title ?? request.resourceId}</Link></dd>
        <dt>Кількість</dt>
        <dd>{request.quantity} місць учасника</dd>
        <dt>Ціна за місце (зафіксована при створенні)</dt>
        <dd>{formatMinor(request.unitPriceMinor)}</dd>
        <dt>Сума</dt>
        <dd data-testid="request-total">{formatMinor(request.totalMinor)}</dd>
        {resource && resource.priceMinor !== request.unitPriceMinor && (
          <>
            <dt>Поточна ціна заняття</dt>
            <dd>{formatMinor(resource.priceMinor)} — на цю заявку не впливає</dd>
          </>
        )}
        <dt>Код учасника</dt>
        <dd>{request.customerCode}</dd>
        <dt>Створено</dt>
        <dd>{formatDateTime(request.createdAt)} <small className="muted">({formatUtc(request.createdAt)})</small></dd>
      </dl>
      {cancel.notice && <StatusPanel kind="info" title={cancel.notice} />}
      {cancel.error && <StatusPanel kind="error" title="Не вдалося скасувати" error={cancel.error} />}
      {request.status === 'Active' ? (
        <button type="button" className="danger" onClick={() => cancel.ask(request)}>Скасувати бронювання</button>
      ) : (
        <p className="muted">Заявку вже скасовано. Вона залишається в історії; повторне скасування не повертає місця вдруге.</p>
      )}
      <ConfirmDialog open={Boolean(cancel.target)} title="Скасувати бронювання?" confirmLabel="Так, скасувати" cancelLabel="Ні" busy={cancel.busy} onConfirm={cancel.confirm} onCancel={cancel.close}>
        <p>{request.quantity} місць буде повернуто один раз.</p>
      </ConfirmDialog>
    </article>
  );
}

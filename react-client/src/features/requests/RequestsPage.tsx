import { Link, useSearchParams } from 'react-router';
import { useGetRequestsQuery } from '../../shared/api';
import { formatDateTime, formatMinor, toAppError } from '../../shared/domain';
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle';
import { StatusBadge } from '../../shared/ui/Badges';
import { ConfirmDialog } from '../../shared/ui/ConfirmDialog';
import { StatusPanel } from '../../shared/ui/StatusPanel';
import type { RequestStatus } from '../../shared/types';
import { useCancelRequest } from './useCancelRequest';

const PAGE_SIZE = 10;

export function RequestsPage() {
  useDocumentTitle('Бронювання');
  const [params, setParams] = useSearchParams();
  const statusParam = params.get('status');
  const status: RequestStatus | undefined = statusParam === 'Active' || statusParam === 'Cancelled' ? statusParam : undefined;
  const pageParam = Number(params.get('page') ?? '1');
  const page = Number.isSafeInteger(pageParam) && pageParam >= 1 ? pageParam : 1;
  const { data, isLoading, isFetching, isError, error, refetch } = useGetRequestsQuery({ status, page, pageSize: PAGE_SIZE });
  const cancel = useCancelRequest();
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  const setFilter = (next: Record<string, string>) => setParams(new URLSearchParams(next));

  return (
    <section aria-labelledby="req-title">
      <h1 id="req-title">Бронювання занять</h1>
      <div className="row" role="group" aria-label="Фільтр за статусом">
        <button type="button" aria-pressed={!status} onClick={() => setFilter({})}>Усі</button>
        <button type="button" aria-pressed={status === 'Active'} onClick={() => setFilter({ status: 'Active' })}>Активні</button>
        <button type="button" aria-pressed={status === 'Cancelled'} onClick={() => setFilter({ status: 'Cancelled' })}>Скасовані</button>
      </div>
      {cancel.notice && <StatusPanel kind="info" title={cancel.notice} />}
      {cancel.error && <StatusPanel kind="error" title="Не вдалося скасувати" error={cancel.error} />}

      {isError ? (
        <StatusPanel kind="error" error={toAppError(error)} onRetry={refetch} />
      ) : isLoading || !data ? (
        <StatusPanel kind="loading" />
      ) : data.items.length === 0 ? (
        <StatusPanel kind="empty" title="Бронювань із таким статусом немає" />
      ) : (
        <div className="table-wrap" aria-busy={isFetching}>
          <table>
            <caption className="sr-only">Список бронювань</caption>
            <thead>
              <tr>
                <th scope="col">ID</th>
                <th scope="col">Заняття</th>
                <th scope="col">Місць</th>
                <th scope="col">Сума</th>
                <th scope="col">Статус</th>
                <th scope="col">Створено</th>
                <th scope="col">Дія</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((r) => (
                <tr key={r.id}>
                  <td><Link to={`/requests/${r.id}`}>{r.id}</Link></td>
                  <td><Link to={`/catalog/${r.resourceId}`}>{r.resourceId}</Link></td>
                  <td>{r.quantity}</td>
                  <td>{formatMinor(r.totalMinor)}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td><time dateTime={r.createdAt}>{formatDateTime(r.createdAt)}</time></td>
                  <td>
                    {r.status === 'Active' ? (
                      <button type="button" onClick={() => cancel.ask(r)}>Скасувати</button>
                    ) : (
                      <span className="muted">вже скасовано</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <nav className="pager" aria-label="Сторінки бронювань">
            <button type="button" disabled={page <= 1} onClick={() => setFilter({ ...(status ? { status } : {}), page: String(page - 1) })}>← Попередня</button>
            <span>Сторінка {page} з {totalPages}</span>
            <button type="button" disabled={page >= totalPages} onClick={() => setFilter({ ...(status ? { status } : {}), page: String(page + 1) })}>Наступна →</button>
          </nav>
        </div>
      )}
      <ConfirmDialog open={Boolean(cancel.target)} title="Скасувати бронювання?" confirmLabel="Так, скасувати" cancelLabel="Ні" busy={cancel.busy} onConfirm={cancel.confirm} onCancel={cancel.close}>
        <p>Заявка {cancel.target?.id}: {cancel.target?.quantity} місць. Залишок поверне API один раз.</p>
      </ConfirmDialog>
    </section>
  );
}

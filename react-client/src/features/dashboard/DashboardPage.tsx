import { Link } from 'react-router';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { useGetCategoriesQuery, useGetRequestsQuery, useGetResourceQuery, useGetSummaryQuery, useResetDemoMutation } from '../../shared/api';
import { formatDateTime, formatMinor, toAppError } from '../../shared/domain';
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle';
import { StatusBadge } from '../../shared/ui/Badges';
import { ResourceCard } from '../../shared/ui/ResourceCard';
import { StatusPanel } from '../../shared/ui/StatusPanel';
import { selectIsEditor } from '../selection/demoRoleSlice';
import { removeSelected, selectSelectedIds } from '../selection/selectionSlice';

/** Елемент «Обраного»: DTO береться з кешу RTK Query за ID зі slice. */
function SelectedItem({ id }: { id: string }) {
  const dispatch = useAppDispatch();
  const { data, isError, error } = useGetResourceQuery(id);
  const remove = (
    <button type="button" onClick={() => dispatch(removeSelected(id))}>Прибрати з обраного</button>
  );
  if (isError) return <StatusPanel kind="info" title={`${id}: ${toAppError(error).message}`}>{remove}</StatusPanel>;
  if (!data) return <StatusPanel kind="loading" />;
  return <ResourceCard resource={data} actions={remove} />;
}

export function DashboardPage() {
  useDocumentTitle('Огляд');
  const selectedIds = useAppSelector(selectSelectedIds);
  const isEditor = useAppSelector(selectIsEditor);
  const summary = useGetSummaryQuery();
  const latest = useGetRequestsQuery({ page: 1, pageSize: 5 });
  const { data: categories = [] } = useGetCategoriesQuery();
  const [reset, resetState] = useResetDemoMutation();
  const firstCategory = categories[0]?.id ?? 'cat-01';
  // Обов'язковий предметний запит варіанта 19 як готове посилання.
  const presetUrl = `/catalog?categoryId=${firstCategory}&difficulty=Beginner&seats=2&dateFrom=2026-12-01&dateTo=2026-12-31&sort=dateAsc`;

  return (
    <section aria-labelledby="dash-title">
      <h1 id="dash-title">Огляд майстерні</h1>
      {summary.isError ? (
        <StatusPanel kind="error" error={toAppError(summary.error)} onRetry={summary.refetch} />
      ) : !summary.data ? (
        <StatusPanel kind="loading" />
      ) : (
        <dl className="stats" aria-busy={summary.isFetching}>
          <div><dt>Активних занять</dt><dd data-testid="sum-active">{summary.data.activeResourceCount} / {summary.data.resourceCount}</dd></div>
          <div><dt>Вільних місць</dt><dd data-testid="sum-available">{summary.data.availableUnits}</dd></div>
          <div><dt>Активних бронювань</dt><dd>{summary.data.activeRequestCount}</dd></div>
          <div><dt>Скасованих</dt><dd>{summary.data.cancelledRequestCount}</dd></div>
          <div><dt>Зарезервовано місць</dt><dd>{summary.data.reservedUnits}</dd></div>
          <div><dt>Сума активних</dt><dd>{formatMinor(summary.data.activeAmountMinor)}</dd></div>
        </dl>
      )}

      <div className="panel">
        <h2>Предметний запит</h2>
        <p>Заняття виду творчості обраної складності в діапазоні UTC-дат із місцями для N осіб, за часом початку.</p>
        <Link className="button primary" to={presetUrl}>Показати: {categories[0]?.name ?? 'Кераміка'}, початковий рівень, ≥2 місць, грудень 2026</Link>
      </div>

      <h2>Обране ({selectedIds.length})</h2>
      {selectedIds.length === 0 ? (
        <StatusPanel kind="empty" title="Ще нічого не обрано"><p>Додайте заняття зірочкою в <Link to="/catalog">каталозі</Link>.</p></StatusPanel>
      ) : (
        <ul className="grid">
          {selectedIds.map((id) => <li key={id}><SelectedItem id={id} /></li>)}
        </ul>
      )}

      <h2>Останні бронювання</h2>
      {latest.isError ? (
        <StatusPanel kind="error" error={toAppError(latest.error)} onRetry={latest.refetch} />
      ) : !latest.data ? (
        <StatusPanel kind="loading" />
      ) : latest.data.items.length === 0 ? (
        <StatusPanel kind="empty" title="Бронювань немає" />
      ) : (
        <ul className="list">
          {latest.data.items.map((r) => (
            <li key={r.id}>
              <Link to={`/requests/${r.id}`}>{r.id}</Link> · {r.resourceId} · {r.quantity} місць · {formatMinor(r.totalMinor)} · <StatusBadge status={r.status} /> · {formatDateTime(r.createdAt)}
            </li>
          ))}
        </ul>
      )}

      {isEditor && (
        <div className="panel">
          <h2>Демо-інструменти</h2>
          <button type="button" className="danger" disabled={resetState.isLoading} onClick={() => void reset()}>
            Скинути дані API до seed (POST /_demo/reset)
          </button>
          {resetState.isSuccess && <p role="status">Дані відновлено. Усі запити перечитано.</p>}
        </div>
      )}
    </section>
  );
}

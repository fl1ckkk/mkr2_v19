import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { useArchiveResourceMutation, useGetCategoriesQuery, useGetRequestsQuery, useGetResourceQuery } from '../../shared/api';
import { formatDateTime, formatMinor, formatUtc, toAppError } from '../../shared/domain';
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle';
import { AvailabilityBadge, DifficultyBadge } from '../../shared/ui/Badges';
import { ConfirmDialog } from '../../shared/ui/ConfirmDialog';
import { StatusPanel } from '../../shared/ui/StatusPanel';
import { selectIsEditor } from '../selection/demoRoleSlice';
import { selectIsSelected, toggleSelected } from '../selection/selectionSlice';
import { NotFoundPanel } from '../../app/NotFoundPage';
import type { AppError } from '../../shared/types';

/**
 * Detail творчого заняття. resourceId з route parameter → аргумент RTK Query (ключ кешу).
 * Розрізняємо: 404 від API (невідомий id) і тимчасову помилку (500 / мережа) з кнопкою повтору.
 */
export function ResourceDetailPage() {
  const { resourceId = '' } = useParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const isEditor = useAppSelector(selectIsEditor);
  const isSelected = useAppSelector((s) => selectIsSelected(s, resourceId));
  const { data: resource, isLoading, isFetching, isError, error, refetch } = useGetResourceQuery(resourceId);
  const { data: categories = [] } = useGetCategoriesQuery();
  const { data: activeRequests } = useGetRequestsQuery({ resourceId, status: 'Active', pageSize: 100 }, { skip: !resource });
  const [archive, archiveState] = useArchiveResourceMutation();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [archiveError, setArchiveError] = useState<AppError | null>(null);
  useDocumentTitle(resource?.title ?? 'Заняття');

  if (isLoading) return <StatusPanel kind="loading" label="Завантаження заняття…" />;
  if (isError) {
    const appError = toAppError(error);
    if (appError.status === 404) return <NotFoundPanel what={`Заняття з ID «${resourceId}» не знайдено`} />;
    return <StatusPanel kind="error" title="Тимчасова помилка API" error={appError} onRetry={refetch} />;
  }
  if (!resource) return null;

  const category = categories.find((c) => c.id === resource.categoryId);
  const canBook = resource.isActive && resource.available > 0;

  const doArchive = async () => {
    setArchiveError(null);
    try {
      await archive(resource.id).unwrap();
      setConfirmOpen(false);
    } catch (e) {
      setConfirmOpen(false);
      setArchiveError(toAppError(e));
    }
  };

  return (
    <article aria-labelledby="detail-title" aria-busy={isFetching}>
      <p>
        <Link to="/catalog">← До каталогу</Link>
      </p>
      <h1 id="detail-title">{resource.title}</h1>
      {!resource.isActive && (
        <StatusPanel kind="info" title="Заняття архівовано">
          <p>Історія заявок збережена, але нове бронювання неможливе.</p>
        </StatusPanel>
      )}
      <p className="card__badges">
        <DifficultyBadge value={resource.details.difficulty} />
        <AvailabilityBadge available={resource.available} unit="місць учасника" />
      </p>
      <dl className="details">
        <dt>Вид творчості</dt>
        <dd>{category?.name ?? resource.categoryId}</dd>
        <dt>Початок</dt>
        <dd>
          <time dateTime={resource.details.startsAt}>{formatDateTime(resource.details.startsAt)}</time>{' '}
          <small className="muted">({formatUtc(resource.details.startsAt)})</small>
        </dd>
        <dt>Ціна за місце учасника</dt>
        <dd>{formatMinor(resource.priceMinor)}</dd>
        <dt>Вільних місць</dt>
        <dd data-testid="detail-available">{resource.available}</dd>
        <dt>Активних бронювань</dt>
        <dd>{activeRequests ? activeRequests.total : '…'}</dd>
        <dt>Опис</dt>
        <dd>{resource.description || '—'}</dd>
        <dt>Теги</dt>
        <dd>{resource.tags.length ? resource.tags.map((t) => `#${t}`).join(' ') : 'немає'}</dd>
        <dt>ID / версія</dt>
        <dd>
          <code>{resource.id}</code> / v{resource.version}
        </dd>
      </dl>

      <div className="row">
        <button type="button" className="primary" disabled={!canBook} onClick={() => navigate(`/catalog/${resource.id}/book`)}>
          Забронювати місця
        </button>
        {!canBook && resource.isActive && <span className="muted">Місць немає — бронювання недоступне.</span>}
        <button type="button" aria-pressed={isSelected} onClick={() => dispatch(toggleSelected(resource.id))}>
          {isSelected ? '★ В обраному' : '☆ До обраного'}
        </button>
        {isEditor && (
          <>
            <Link className="button" to={`/admin/resources/${resource.id}/edit`}>
              Редагувати
            </Link>
            {resource.isActive && (
              <button type="button" className="danger" onClick={() => setConfirmOpen(true)}>
                Архівувати
              </button>
            )}
          </>
        )}
      </div>

      {archiveError && (
        <StatusPanel
          kind="error"
          title={archiveError.code === 'ACTIVE_REQUESTS' ? 'Архівування заборонене' : 'Не вдалося архівувати'}
          error={
            archiveError.code === 'ACTIVE_REQUESTS'
              ? { ...archiveError, message: 'На це заняття є активні бронювання. Спершу скасуйте їх — історія при цьому збережеться.' }
              : archiveError
          }
        />
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Архівувати заняття?"
        confirmLabel="Архівувати"
        busy={archiveState.isLoading}
        onConfirm={doArchive}
        onCancel={() => setConfirmOpen(false)}
      >
        <p>Заняття зникне з каталогу, але залишиться в історії заявок.</p>
      </ConfirmDialog>
    </article>
  );
}

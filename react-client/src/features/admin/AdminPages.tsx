import { useParams } from 'react-router';
import { useGetResourceQuery } from '../../shared/api';
import { toAppError } from '../../shared/domain';
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle';
import { StatusPanel } from '../../shared/ui/StatusPanel';
import { NotFoundPanel } from '../../app/NotFoundPage';
import { ResourceEditor } from './ResourceEditor';

// Цей модуль завантажується ліниво (route.lazy) — окремий chunk у build.

export function ResourceCreatePage() {
  useDocumentTitle('Нове заняття');
  return <ResourceEditor />;
}

export function ResourceEditPage() {
  const { resourceId = '' } = useParams();
  useDocumentTitle('Редагування заняття');
  const { data, isLoading, isError, error, refetch } = useGetResourceQuery(resourceId);
  if (isLoading) return <StatusPanel kind="loading" label="Завантаження редактора…" />;
  if (isError && !data) {
    const e = toAppError(error);
    if (e.status === 404) return <NotFoundPanel what={`Заняття «${resourceId}» не знайдено`} />;
    return <StatusPanel kind="error" error={e} onRetry={refetch} />;
  }
  if (!data) return null;
  // key: інший ID → нова чернетка; нова version того самого ID чернетку НЕ скидає.
  return <ResourceEditor key={resourceId} resource={data} latest={data} onReload={refetch} />;
}

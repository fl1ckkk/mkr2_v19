import { Navigate, Outlet, useLocation } from 'react-router';
import { useAppSelector } from './hooks';
import { selectIsEditor } from '../features/selection/demoRoleSlice';

/**
 * Demo guard: viewer не відкриває редактор через UI і отримує зрозумілий redirect.
 * Це лише UX. Справжню перевірку виконує сервер (403 без X-Demo-Role: editor).
 */
export function RequireEditor() {
  const isEditor = useAppSelector(selectIsEditor);
  const location = useLocation();
  if (!isEditor) return <Navigate to="/catalog" replace state={{ denied: location.pathname }} />;
  return <Outlet />;
}

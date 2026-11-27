import { lazy, Suspense } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router';
import { StatusPanel } from '../shared/ui/StatusPanel';
import { Layout } from './Layout';
import { NotFoundPage, RouteErrorPage } from './NotFoundPage';
import { RequireEditor } from './RequireEditor';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { CatalogPage } from '../features/catalog/CatalogPage';
import { ResourceDetailPage } from '../features/catalog/ResourceDetailPage';
import { BookingPage } from '../features/requests/BookingPage';
import { RequestsPage } from '../features/requests/RequestsPage';
import { RequestDetailPage } from '../features/requests/RequestDetailPage';

/**
 * Lazy-область редактора. React.lazy (а не route.lazy) — свідомо: chunk запитується лише тоді,
 * коли RequireEditor відрендерив Outlet, тобто viewer за прямим URL його взагалі не завантажує.
 */
const ResourceCreatePage = lazy(() => import('../features/admin/AdminPages').then((m) => ({ default: m.ResourceCreatePage })));
const ResourceEditPage = lazy(() => import('../features/admin/AdminPages').then((m) => ({ default: m.ResourceEditPage })));
const editorFallback = <StatusPanel kind="loading" label="Завантаження редактора…" />;

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Layout />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'catalog', element: <CatalogPage /> },
      { path: 'catalog/:resourceId', element: <ResourceDetailPage /> },
      { path: 'catalog/:resourceId/book', element: <BookingPage /> },
      { path: 'requests', element: <RequestsPage /> },
      { path: 'requests/:requestId', element: <RequestDetailPage /> },
      {
        path: 'admin',
        element: <RequireEditor />,
        children: [
          { path: 'resources/new', element: <Suspense fallback={editorFallback}><ResourceCreatePage /></Suspense> },
          { path: 'resources/:resourceId/edit', element: <Suspense fallback={editorFallback}><ResourceEditPage /></Suspense> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export const createAppRouter = () => createBrowserRouter(routes);

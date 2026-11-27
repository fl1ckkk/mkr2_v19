import { Routes } from '@angular/router';
import { categoriesResolver, editorGuard } from './features/admin/admin.guards';
import { CatalogComponent } from './features/catalog/catalog.component';
import { ResourceDetailComponent } from './features/catalog/resource-detail.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { NotFoundComponent } from './features/not-found.component';
import { BookingComponent } from './features/requests/booking.component';
import { RequestDetailComponent } from './features/requests/request-detail.component';
import { RequestsComponent } from './features/requests/requests.component';

export const routes: Routes = [
  { path: '', component: DashboardComponent, title: 'Огляд · Майстерня творчості' },
  { path: 'catalog', component: CatalogComponent, resolve: { categories: categoriesResolver }, runGuardsAndResolvers: 'pathParamsChange', title: 'Каталог занять' },
  { path: 'catalog/:resourceId', component: ResourceDetailComponent, title: 'Заняття' },
  { path: 'catalog/:resourceId/book', component: BookingComponent, title: 'Бронювання заняття' },
  { path: 'requests', component: RequestsComponent, title: 'Бронювання' },
  { path: 'requests/:requestId', component: RequestDetailComponent, title: 'Деталі бронювання' },
  {
    path: 'admin',
    canMatch: [editorGuard],
    // Lazy: код редактора — окремий chunk; статичного імпорту цієї області тут немає.
    loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
  },
  { path: '**', component: NotFoundComponent, title: 'Сторінку не знайдено' },
];

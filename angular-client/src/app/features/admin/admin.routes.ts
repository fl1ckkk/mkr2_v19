import { Routes } from '@angular/router';
import { categoriesResolver, resourceResolver, unsavedChangesGuard } from './admin.guards';
import { ResourceEditorComponent } from './resource-editor.component';

/** Lazy-область адміністрування (loadChildren). Окремий chunk у build. */
export const ADMIN_ROUTES: Routes = [
  { path: 'resources/new', component: ResourceEditorComponent, resolve: { categories: categoriesResolver }, canDeactivate: [unsavedChangesGuard], title: 'Нове заняття' },
  {
    path: 'resources/:resourceId/edit',
    component: ResourceEditorComponent,
    resolve: { categories: categoriesResolver, loaded: resourceResolver },
    canDeactivate: [unsavedChangesGuard],
    title: 'Редагування заняття',
  },
];

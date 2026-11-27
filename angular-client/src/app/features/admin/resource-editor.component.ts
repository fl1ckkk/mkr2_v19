import { Component, OnInit, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { toAppError } from '../../core/app-error';
import { DataSyncService } from '../../core/data-sync.service';
import { DIFFICULTIES, LIMITS, LOCAL_TIME_ZONE } from '../../core/domain';
import type { AppError, Category, Resource } from '../../core/models';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog.component';
import { FieldErrorComponent } from '../../shared/field-error.component';
import { FocusFirstInvalidDirective } from '../../shared/focus-first-invalid.directive';
import { DifficultyLabelPipe, MoneyPipe } from '../../shared/pipes';
import { StatusPanelComponent } from '../../shared/status-panel.component';
import { NotFoundComponent } from '../not-found.component';
import type { HasUnsavedChanges, ResourceResolveResult } from './admin.guards';
import {
  applyServerErrors,
  createResourceForm,
  diffPatch,
  allErrorMessages,
  firstErrorMessage,
  resetFormFrom,
  resourceToWrite,
  tagControl,
  toResourceWrite,
} from './resource-form';

@Component({
  selector: 'app-resource-editor',
  imports: [ReactiveFormsModule, RouterLink, StatusPanelComponent, FieldErrorComponent, ConfirmDialogComponent, FocusFirstInvalidDirective, DifficultyLabelPipe, MoneyPipe, NotFoundComponent],
  templateUrl: './resource-editor.component.html',
})
export class ResourceEditorComponent implements OnInit, HasUnsavedChanges {
  /** Дані resolver-ів через withComponentInputBinding. */
  readonly loaded = input<ResourceResolveResult | undefined>(undefined);
  readonly categories = input<Category[]>([]);

  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(ApiService);
  private readonly sync = inject(DataSyncService);
  private readonly router = inject(Router);

  readonly form = createResourceForm(this.fb);
  protected readonly difficulties = DIFFICULTIES;
  protected readonly timeZone = LOCAL_TIME_ZONE;
  protected readonly maxTags = LIMITS.tagsMax;

  /** Збережена модель, від якої рахується diff і expectedVersion. */
  readonly base = signal<Resource | null>(null);
  readonly loadError = signal<AppError | null>(null);
  readonly saving = signal(false);
  readonly submitError = signal<AppError | null>(null);
  readonly conflict = signal<Resource | null>(null);
  readonly savedMessage = signal<string | null>(null);
  protected readonly leaveOpen = signal(false);
  private leaveResolver: ((ok: boolean) => void) | null = null;

  ngOnInit(): void {
    const loaded = this.loaded();
    if (!loaded) return; // режим створення
    if ('error' in loaded) {
      this.loadError.set(loaded.error);
      return;
    }
    this.base.set(loaded.resource);
    resetFormFrom(this.form, this.fb, loaded.resource);
  }

  get isEdit(): boolean {
    return this.loaded() !== undefined;
  }

  // ---------- Теги (FormArray) ----------
  addTag(): void {
    this.form.controls.tags.push(tagControl(this.fb));
    this.form.controls.tags.markAsDirty();
  }

  removeTag(index: number): void {
    this.form.controls.tags.removeAt(index);
    this.form.controls.tags.markAsDirty();
  }

  protected err(path: string): string | null {
    const control = this.form.get(path);
    if (!control || control.valid || !(control.touched || control.dirty)) return null;
    return path === 'tags' ? allErrorMessages(control.errors) : firstErrorMessage(control.errors);
  }

  // ---------- Збереження ----------
  save(): void {
    this.submitError.set(null);
    this.savedMessage.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    const dto = toResourceWrite(this.form);
    const base = this.base();
    this.saving.set(true);
    if (!base) {
      this.api.createResource(dto).subscribe({
        next: (created) => {
          this.saving.set(false);
          this.form.markAsPristine(); // guard більше не блокує
          this.sync.notifyChanged();
          void this.router.navigate(['/catalog', created.id]);
        },
        error: (e: unknown) => this.onSaveError(toAppError(e)),
      });
      return;
    }
    const patch = diffPatch(dto, resourceToWrite(base));
    if (Object.keys(patch).length === 0) {
      this.saving.set(false);
      this.savedMessage.set('Змін немає — нічого не надіслано.');
      this.form.markAsPristine();
      return;
    }
    this.api.updateResource(base.id, base.version, patch).subscribe({
      next: (updated) => {
        this.saving.set(false);
        this.base.set(updated);
        this.conflict.set(null);
        resetFormFrom(this.form, this.fb, updated); // нова модель + pristine
        this.savedMessage.set(`Збережено. Нова версія v${updated.version}.`);
        this.sync.notifyChanged();
      },
      error: (e: unknown) => this.onSaveError(toAppError(e)),
    });
  }

  private onSaveError(error: AppError): void {
    this.saving.set(false);
    // Введення НЕ очищується: лише позначаємо помилки на controls.
    applyServerErrors(this.form, error.fields);
    this.submitError.set(error);
    if (error.code === 'VERSION_CONFLICT' && this.base()) {
      this.api.getResource(this.base()!.id).subscribe({ next: (latest) => this.conflict.set(latest), error: () => undefined });
    }
  }

  /** Свідоме узгодження: беремо серверну версію як базу, але залишаємо свої значення. */
  keepMine(): void {
    const latest = this.conflict();
    if (!latest) return;
    this.base.set(latest);
    this.conflict.set(null);
    this.submitError.set(null);
  }

  discardMine(): void {
    const latest = this.conflict();
    if (!latest) return;
    this.base.set(latest);
    resetFormFrom(this.form, this.fb, latest);
    this.conflict.set(null);
    this.submitError.set(null);
  }

  // ---------- CanDeactivate ----------
  hasUnsavedChanges(): boolean {
    return this.form.dirty && !this.saving();
  }

  confirmLeave(): Promise<boolean> {
    this.leaveOpen.set(true);
    return new Promise<boolean>((resolve) => (this.leaveResolver = resolve));
  }

  protected answerLeave(ok: boolean): void {
    this.leaveOpen.set(false);
    this.leaveResolver?.(ok);
    this.leaveResolver = null;
  }
}

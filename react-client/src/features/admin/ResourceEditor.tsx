import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useCreateResourceMutation, useGetCategoriesQuery, useUpdateResourceMutation } from '../../shared/api';
import { DIFFICULTIES, DIFFICULTY_LABELS, formatMinor, LOCAL_TIME_ZONE, toAppError } from '../../shared/domain';
import { useUnsavedChangesPrompt } from '../../shared/hooks/useUnsavedChangesPrompt';
import { ConfirmDialog } from '../../shared/ui/ConfirmDialog';
import { FieldError } from '../../shared/ui/FieldError';
import { StatusPanel } from '../../shared/ui/StatusPanel';
import type { AppError, Resource, ResourceWrite } from '../../shared/types';
import { TagsEditor } from './TagsEditor';
import {
  emptyFormValues,
  FIELD_ORDER,
  fromResource,
  hasErrors,
  isDirty,
  mapServerFields,
  toResourceWrite,
  validateResourceForm,
  type FieldName,
  type FormErrors,
  type ResourceFormValues,
} from './resourceForm';

interface Props {
  /** undefined → створення; Resource → редагування. */
  resource?: Resource;
  /** Найсвіжіша версія з кешу RTK Query (для виявлення конфлікту). */
  latest?: Resource;
  onReload?: () => void;
}

/** Лише змінені поля: незмінений available не перезаписує резерви, зроблені іншими клієнтами. */
function diffPatch(next: ResourceWrite, base: ResourceWrite): Partial<ResourceWrite> {
  const patch: Partial<ResourceWrite> = {};
  (Object.keys(next) as Array<keyof ResourceWrite>).forEach((key) => {
    if (JSON.stringify(next[key]) !== JSON.stringify(base[key])) (patch as Record<string, unknown>)[key] = next[key];
  });
  return patch;
}

export function ResourceEditor({ resource, latest, onReload }: Props) {
  const navigate = useNavigate();
  const isEdit = Boolean(resource);
  const [baseline, setBaseline] = useState<ResourceFormValues>(() => (resource ? fromResource(resource) : emptyFormValues()));
  const [values, setValues] = useState<ResourceFormValues>(baseline);
  const [baseVersion, setBaseVersion] = useState(resource?.version ?? 0);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<AppError | null>(null);
  const [conflict, setConflict] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [navigateTo, setNavigateTo] = useState<string | null>(null);
  const fieldRefs = useRef<Partial<Record<FieldName, HTMLElement | null>>>({});
  const { data: categories = [] } = useGetCategoriesQuery();
  const [createResource, createState] = useCreateResourceMutation();
  const [updateResource, updateState] = useUpdateResourceMutation();
  const saving = createState.isLoading || updateState.isLoading;

  const dirty = isDirty(values, baseline);
  const blocker = useUnsavedChangesPrompt(dirty && !navigateTo);

  // Програмний перехід ПІСЛЯ того, як baseline оновився і блокування знято.
  useEffect(() => {
    if (navigateTo) navigate(navigateTo);
  }, [navigateTo, navigate]);

  const set = <K extends keyof ResourceFormValues>(key: K, value: ResourceFormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setSavedMessage(null);
    if (key in errors) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const focusFirstError = (errs: FormErrors) => {
    const first = FIELD_ORDER.find((f) => errs[f]) ?? (errs.tagItems ? 'tags' : undefined);
    if (first) fieldRefs.current[first]?.focus();
  };

  const submit = async () => {
    setSubmitError(null);
    setSavedMessage(null);
    const localErrors = validateResourceForm(values);
    setErrors(localErrors);
    if (hasErrors(localErrors)) {
      focusFirstError(localErrors);
      return;
    }
    const dto = toResourceWrite(values);
    try {
      if (!resource) {
        const created = await createResource(dto).unwrap();
        setBaseline(values);
        setNavigateTo(`/catalog/${created.id}`);
      } else {
        const patch = diffPatch(dto, toResourceWrite(baseline));
        if (Object.keys(patch).length === 0) {
          setSavedMessage('Змін немає — нічого не надіслано.');
          return;
        }
        const updated = await updateResource({ id: resource.id, expectedVersion: baseVersion, patch }).unwrap();
        const fresh = fromResource(updated);
        setBaseline(fresh);
        setValues(fresh);
        setBaseVersion(updated.version);
        setConflict(false);
        setSavedMessage(`Збережено. Нова версія v${updated.version}.`);
      }
    } catch (e) {
      // Введення НЕ очищується за жодної помилки.
      const appError = toAppError(e);
      if (appError.code === 'VERSION_CONFLICT') {
        setConflict(true);
        onReload?.();
      }
      const serverErrors = mapServerFields(appError.fields);
      setErrors(serverErrors);
      setSubmitError(appError);
      focusFirstError(serverErrors);
    }
  };

  const errId = (f: string) => `err-${f}`;
  const reg = (f: FieldName) => (el: HTMLElement | null) => {
    fieldRefs.current[f] = el;
  };
  const tagItems = errors.tagItems;

  return (
    <section aria-labelledby="ed-title">
      <h1 id="ed-title">{isEdit ? `Редагування: ${resource?.title}` : 'Нове творче заняття'}</h1>
      <p className="muted">
        Демо-редактор (X-Demo-Role: editor) — навчальна імітація, не справжній захист. {isEdit && <>Версія чернетки: v{baseVersion}.</>}
      </p>

      {conflict && latest && (
        <StatusPanel kind="error" title="Конфлікт версій (409)" error={{ status: 409, code: 'VERSION_CONFLICT', message: `Заняття змінив інший користувач: на сервері v${latest.version}, ваша чернетка базується на v${baseVersion}. Ваше введення збережено.`, fields: {} }}>
        </StatusPanel>
      )}
      {conflict && latest && (
        <div className="panel" role="region" aria-label="Узгодження конфлікту">
          <p>
            На сервері зараз: «{latest.title}», {formatMinor(latest.priceMinor)}, вільно {latest.available}, складність {DIFFICULTY_LABELS[latest.details.difficulty]}.
          </p>
          <div className="row">
            <button
              type="button"
              className="primary"
              onClick={() => {
                // Свідоме рішення: беремо серверну версію як нову базу, але залишаємо свої значення.
                setBaseline(fromResource(latest));
                setBaseVersion(latest.version);
                setConflict(false);
                setSubmitError(null);
              }}
            >
              Залишити мої зміни поверх v{latest.version}
            </button>
            <button
              type="button"
              onClick={() => {
                const fresh = fromResource(latest);
                setBaseline(fresh);
                setValues(fresh);
                setBaseVersion(latest.version);
                setConflict(false);
                setSubmitError(null);
              }}
            >
              Відкинути чернетку й завантажити v{latest.version}
            </button>
          </div>
        </div>
      )}
      {submitError && !conflict && <StatusPanel kind="error" title="Не збережено" error={submitError} />}
      {savedMessage && <StatusPanel kind="info" title={savedMessage} />}

      <form
        className="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="field">
          <label htmlFor="r-title">Назва *</label>
          <input id="r-title" ref={reg('title')} value={values.title} aria-invalid={Boolean(errors.title)} aria-describedby={errId('title')} onChange={(e) => set('title', e.target.value)} />
          <FieldError id={errId('title')} message={errors.title} />
        </div>
        <div className="field">
          <label htmlFor="r-cat">Вид творчості *</label>
          <select id="r-cat" ref={reg('categoryId')} value={values.categoryId} aria-invalid={Boolean(errors.categoryId)} aria-describedby={errId('categoryId')} onChange={(e) => set('categoryId', e.target.value)}>
            <option value="">— оберіть —</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <FieldError id={errId('categoryId')} message={errors.categoryId} />
        </div>
        <div className="field">
          <label htmlFor="r-price">Ціна за місце, грн *</label>
          <input id="r-price" ref={reg('priceUah')} inputMode="decimal" value={values.priceUah} aria-invalid={Boolean(errors.priceUah)} aria-describedby={errId('priceUah')} onChange={(e) => set('priceUah', e.target.value)} />
          <small className="muted">0 — безкоштовне заняття. До 2 знаків після коми.</small>
          <FieldError id={errId('priceUah')} message={errors.priceUah} />
        </div>
        <div className="field">
          <label htmlFor="r-avail">Вільні місця учасника *</label>
          <input id="r-avail" ref={reg('available')} type="number" min={0} step={1} value={values.available} aria-invalid={Boolean(errors.available)} aria-describedby={errId('available')} onChange={(e) => set('available', e.target.value)} />
          <FieldError id={errId('available')} message={errors.available} />
        </div>
        <div className="field">
          <label htmlFor="r-starts">Початок (ваша зона: {LOCAL_TIME_ZONE}) *</label>
          <input id="r-starts" ref={reg('startsAtLocal')} type="datetime-local" value={values.startsAtLocal} aria-invalid={Boolean(errors.startsAtLocal)} aria-describedby={errId('startsAtLocal')} onChange={(e) => set('startsAtLocal', e.target.value)} />
          <small className="muted">API зберігає момент в UTC; фільтр дат каталогу працює за UTC-днем.</small>
          <FieldError id={errId('startsAtLocal')} message={errors.startsAtLocal} />
        </div>
        <fieldset className="field" ref={reg('difficulty')} tabIndex={-1} aria-invalid={Boolean(errors.difficulty)} aria-describedby={errId('difficulty')}>
          <legend>Складність *</legend>
          {DIFFICULTIES.map((d) => (
            <label key={d} className="inline">
              <input type="radio" name="difficulty" value={d} checked={values.difficulty === d} onChange={() => set('difficulty', d)} /> {DIFFICULTY_LABELS[d]}
            </label>
          ))}
          <FieldError id={errId('difficulty')} message={errors.difficulty} />
        </fieldset>
        <div className="field">
          <label htmlFor="r-desc">Опис</label>
          <textarea id="r-desc" ref={reg('description')} rows={3} value={values.description} aria-invalid={Boolean(errors.description)} aria-describedby={errId('description')} onChange={(e) => set('description', e.target.value)} />
          <FieldError id={errId('description')} message={errors.description} />
        </div>
        <div ref={reg('tags')} tabIndex={-1}>
          <TagsEditor tags={values.tags} listError={errors.tags} itemErrors={tagItems} onChange={(tags) => { set('tags', tags); setErrors((e) => ({ ...e, tags: undefined, tagItems: undefined })); }} />
        </div>
        <div className="row">
          <button type="submit" className="primary" disabled={saving} aria-busy={saving}>
            {saving ? 'Збереження…' : 'Зберегти'}
          </button>
          <Link to={resource ? `/catalog/${resource.id}` : '/catalog'}>Скасувати</Link>
          {dirty && <span className="badge badge--muted">● Є незбережені зміни</span>}
        </div>
      </form>

      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Вийти без збереження?"
        confirmLabel="Вийти й втратити зміни"
        cancelLabel="Залишитися"
        onConfirm={() => blocker.proceed?.()}
        onCancel={() => blocker.reset?.()}
      >
        <p>У формі є незбережені зміни.</p>
      </ConfirmDialog>
    </section>
  );
}

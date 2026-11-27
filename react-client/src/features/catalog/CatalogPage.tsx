import { useSearchParams } from 'react-router';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { useGetCategoriesQuery, useGetResourcesQuery } from '../../shared/api';
import { SEARCH_DEBOUNCE_MS, CATALOG_PAGE_SIZE } from '../../shared/config';
import { DIFFICULTIES, DIFFICULTY_LABELS, toAppError } from '../../shared/domain';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue';
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle';
import { ResourceCard } from '../../shared/ui/ResourceCard';
import { StatusPanel } from '../../shared/ui/StatusPanel';
import { FieldError } from '../../shared/ui/FieldError';
import { selectSelectedIds, toggleSelected } from '../selection/selectionSlice';
import {
  applyFilterChange,
  parseCatalogParams,
  SORT_LABELS,
  SORTS,
  toResourceQuery,
  toSearchParams,
  validateCatalogFilters,
  type CatalogFilters,
} from './catalogParams';
import type { Difficulty, ResourceSort } from '../../shared/types';

function toIntOrNull(text: string): number | null {
  return /^\d+$/.test(text) ? Number(text) : null;
}

export function CatalogPage() {
  useDocumentTitle('Каталог занять');
  const [searchParams, setSearchParams] = useSearchParams();
  const dispatch = useAppDispatch();
  const selectedIds = useAppSelector(selectSelectedIds);

  // Похідні значення обчислюються під час render — без effect і без копії в state.
  const { filters, warnings } = parseCatalogParams(searchParams);
  const crossErrors = validateCatalogFilters(filters);
  const hasCrossErrors = Object.keys(crossErrors).length > 0;

  // Debounce аргументів запиту: URL оновлюється одразу (Back/Forward), а HTTP — після паузи.
  const queryArgs = useDebouncedValue(toResourceQuery(filters), SEARCH_DEBOUNCE_MS);
  const { currentData, data, isLoading, isFetching, isError, error, refetch } = useGetResourcesQuery(queryArgs, {
    skip: hasCrossErrors,
  });
  const { data: categories = [] } = useGetCategoriesQuery();
  const categoryName = (id: string) => categories.find((c) => c.id === id)?.name;

  const update = (patch: Partial<CatalogFilters>, replace = false) => {
    setSearchParams(toSearchParams(applyFilterChange(filters, patch)), { replace });
  };

  // currentData — лише для поточних аргументів; data — попередній результат, поки йде оновлення.
  const shown = currentData ?? data;
  const totalPages = shown ? Math.max(1, Math.ceil(shown.total / CATALOG_PAGE_SIZE)) : 1;

  return (
    <section aria-labelledby="catalog-title">
      <h1 id="catalog-title">Каталог творчих занять</h1>

      <form className="filters" role="search" onSubmit={(e) => e.preventDefault()} aria-label="Фільтри каталогу">
        <div className="field">
          <label htmlFor="f-q">Пошук у назві чи описі</label>
          <input id="f-q" type="search" value={filters.q} maxLength={120} onChange={(e) => update({ q: e.target.value }, true)} />
        </div>
        <div className="field">
          <label htmlFor="f-cat">Вид творчості</label>
          <select id="f-cat" value={filters.categoryId} onChange={(e) => update({ categoryId: e.target.value })}>
            <option value="">Усі</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-diff">Складність</label>
          <select id="f-diff" value={filters.difficulty} onChange={(e) => update({ difficulty: e.target.value as Difficulty | '' })}>
            <option value="">Будь-яка</option>
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {DIFFICULTY_LABELS[d]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-seats">Місць для N осіб (мін.)</label>
          <input id="f-seats" type="number" min={1} step={1} inputMode="numeric" value={filters.seats ?? ''} onChange={(e) => update({ seats: toIntOrNull(e.target.value) || null })} />
        </div>
        <fieldset className="field field--pair">
          <legend>Ціна за місце, грн</legend>
          <label htmlFor="f-min">від</label>
          <input id="f-min" type="number" min={0} step={1} value={filters.minPrice ?? ''} aria-invalid={Boolean(crossErrors.price)} aria-describedby="err-price" onChange={(e) => update({ minPrice: toIntOrNull(e.target.value) })} />
          <label htmlFor="f-max">до</label>
          <input id="f-max" type="number" min={0} step={1} value={filters.maxPrice ?? ''} aria-invalid={Boolean(crossErrors.price)} aria-describedby="err-price" onChange={(e) => update({ maxPrice: toIntOrNull(e.target.value) })} />
          <FieldError id="err-price" message={crossErrors.price} />
        </fieldset>
        <fieldset className="field field--pair">
          <legend>Дата початку (UTC-дні, включно)</legend>
          <label htmlFor="f-from">від</label>
          <input id="f-from" type="date" value={filters.dateFrom} aria-invalid={Boolean(crossErrors.date)} aria-describedby="err-date" onChange={(e) => update({ dateFrom: e.target.value })} />
          <label htmlFor="f-to">до</label>
          <input id="f-to" type="date" value={filters.dateTo} aria-invalid={Boolean(crossErrors.date)} aria-describedby="err-date" onChange={(e) => update({ dateTo: e.target.value })} />
          <FieldError id="err-date" message={crossErrors.date} />
        </fieldset>
        <div className="field">
          <label htmlFor="f-sort">Сортування</label>
          <select id="f-sort" value={filters.sort} onChange={(e) => update({ sort: e.target.value as ResourceSort })}>
            {SORTS.map((s) => (
              <option key={s} value={s}>
                {SORT_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
        <div className="field field--end">
          <button type="button" onClick={() => setSearchParams(new URLSearchParams())}>
            Скинути фільтри
          </button>
        </div>
      </form>

      {warnings.length > 0 && (
        <StatusPanel kind="info" title="Частину параметрів URL проігноровано">
          <ul>
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </StatusPanel>
      )}

      <div aria-live="polite" className="sr-status">
        {isFetching && shown ? 'Оновлення результатів…' : ''}
      </div>

      {hasCrossErrors ? (
        <StatusPanel kind="info" title="Виправте фільтр, щоб виконати пошук" />
      ) : isError ? (
        <StatusPanel kind="error" title="Не вдалося завантажити каталог" error={toAppError(error)} onRetry={refetch} />
      ) : !shown || isLoading ? (
        <StatusPanel kind="loading" label="Завантаження каталогу…" />
      ) : shown.items.length === 0 && !isFetching ? (
        <StatusPanel kind="empty" title="Немає занять за цими умовами">
          <p>Змініть або скиньте фільтри. Застосовано: усі умови разом (AND).</p>
        </StatusPanel>
      ) : (
        <>
          <p className="muted">
            Знайдено: <strong data-testid="catalog-total">{shown.total}</strong>
            {isFetching && <span className="badge badge--muted"> оновлення…</span>}
          </p>
          <ul className={`grid${isFetching && !currentData ? ' grid--stale' : ''}`} aria-busy={isFetching} data-testid="catalog-list">
            {shown.items.map((resource) => {
              const selected = selectedIds.includes(resource.id);
              return (
                <li key={resource.id}>
                  <ResourceCard
                    resource={resource}
                    categoryName={categoryName(resource.categoryId)}
                    actions={
                      <button type="button" aria-pressed={selected} onClick={() => dispatch(toggleSelected(resource.id))}>
                        {selected ? '★ В обраному' : '☆ До обраного'}
                      </button>
                    }
                  />
                </li>
              );
            })}
          </ul>
          <nav className="pager" aria-label="Сторінки каталогу">
            <button type="button" disabled={filters.page <= 1} onClick={() => update({ page: filters.page - 1 })}>
              ← Попередня
            </button>
            <span>
              Сторінка {filters.page} з {totalPages}
            </span>
            <button type="button" disabled={filters.page >= totalPages} onClick={() => update({ page: filters.page + 1 })}>
              Наступна →
            </button>
          </nav>
        </>
      )}
    </section>
  );
}

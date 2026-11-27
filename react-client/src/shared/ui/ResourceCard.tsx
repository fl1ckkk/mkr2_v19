import { Link } from 'react-router';
import type { ReactNode } from 'react';
import { formatDateTime, formatMinor } from '../domain';
import type { Resource } from '../types';
import { AvailabilityBadge, DifficultyBadge } from './Badges';

interface Props {
  resource: Resource;
  categoryName?: string;
  /** Додаткові дії (наприклад, кнопка «Обране») — картка не знає про Redux. */
  actions?: ReactNode;
}

/** Картка творчого заняття. Використовується в каталозі та в «Обраному» на dashboard. */
export function ResourceCard({ resource, categoryName, actions }: Props) {
  return (
    <article className={`card${resource.isActive ? '' : ' card--archived'}`} aria-labelledby={`res-title-${resource.id}`}>
      <header className="card__head">
        <h3 id={`res-title-${resource.id}`}>
          <Link to={`/catalog/${resource.id}`}>{resource.title}</Link>
        </h3>
        {!resource.isActive && <span className="badge badge--muted">Архівовано</span>}
      </header>
      <dl className="card__meta">
        {categoryName && (
          <>
            <dt>Вид творчості</dt>
            <dd>{categoryName}</dd>
          </>
        )}
        <dt>Початок</dt>
        <dd>
          <time dateTime={resource.details.startsAt}>{formatDateTime(resource.details.startsAt)}</time>
        </dd>
        <dt>Ціна за місце</dt>
        <dd>{formatMinor(resource.priceMinor)}</dd>
      </dl>
      <p className="card__badges">
        <DifficultyBadge value={resource.details.difficulty} />
        <AvailabilityBadge available={resource.available} />
      </p>
      {resource.tags.length > 0 && (
        <ul className="tags" aria-label="Теги">
          {resource.tags.map((tag) => (
            <li key={tag}>#{tag}</li>
          ))}
        </ul>
      )}
      {actions && <div className="card__actions">{actions}</div>}
    </article>
  );
}

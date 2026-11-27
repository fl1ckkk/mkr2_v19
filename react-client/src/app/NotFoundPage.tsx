import { Link, isRouteErrorResponse, useRouteError } from 'react-router';
import { useDocumentTitle } from '../shared/hooks/useDocumentTitle';

/** Спільна панель «не знайдено» — для невідомого URL і для невідомого ID від API. */
export function NotFoundPanel({ what }: { what: string }) {
  return (
    <section className="status status--empty" role="alert" aria-labelledby="nf-title">
      <h1 id="nf-title">404 — {what}</h1>
      <p>Перевірте адресу або поверніться до каталогу.</p>
      <p className="row">
        <Link to="/catalog">До каталогу занять</Link>
        <Link to="/">На головну</Link>
      </p>
    </section>
  );
}

export function NotFoundPage() {
  useDocumentTitle('Сторінку не знайдено');
  return <NotFoundPanel what="сторінку не знайдено" />;
}

/** errorElement маршрутизатора: збій lazy-chunk або непередбачена помилка рендеру. */
export function RouteErrorPage() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : error instanceof Error ? error.message : 'Невідома помилка';
  return (
    <section className="status status--error" role="alert">
      <h1>Помилка маршруту</h1>
      <p>{message}</p>
      <p className="row">
        <button type="button" onClick={() => window.location.reload()}>Перезавантажити</button>
        <Link to="/">На головну</Link>
      </p>
    </section>
  );
}

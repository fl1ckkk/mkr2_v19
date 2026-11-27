import type { ReactNode } from 'react';
import type { AppError } from '../types';

type Props =
  | { kind: 'loading'; label?: string }
  | { kind: 'empty'; title: string; children?: ReactNode }
  | { kind: 'error'; error: AppError; onRetry?: () => void; title?: string }
  | { kind: 'info'; title: string; children?: ReactNode };

/**
 * Повторно використовувана панель стану: початкове завантаження, порожній результат, помилка.
 * Стан передається текстом і значком, а не лише кольором.
 */
export function StatusPanel(props: Props) {
  switch (props.kind) {
    case 'loading':
      return (
        <div className="status status--loading" role="status" aria-live="polite">
          <span aria-hidden="true">⏳</span> {props.label ?? 'Завантаження…'}
        </div>
      );
    case 'empty':
      return (
        <div className="status status--empty" role="status">
          <strong><span aria-hidden="true">∅</span> {props.title}</strong>
          {props.children}
        </div>
      );
    case 'info':
      return (
        <div className="status status--info" role="status">
          <strong><span aria-hidden="true">ℹ</span> {props.title}</strong>
          {props.children}
        </div>
      );
    case 'error':
      return (
        <div className="status status--error" role="alert">
          <strong><span aria-hidden="true">⚠</span> {props.title ?? 'Помилка'}</strong>
          <p>
            {props.error.message}{' '}
            <small>
              (HTTP {props.error.status}, {props.error.code})
            </small>
          </p>
          {props.onRetry && (
            <button type="button" onClick={props.onRetry}>
              Повторити читання
            </button>
          )}
        </div>
      );
  }
}

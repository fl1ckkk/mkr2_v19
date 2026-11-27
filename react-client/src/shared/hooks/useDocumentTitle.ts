import { useEffect } from 'react';

/** Синхронізує document.title із зовнішнім світом і відновлює попередній заголовок у cleanup. */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} · Майстерня творчості`;
    return () => {
      document.title = previous;
    };
  }, [title]);
}

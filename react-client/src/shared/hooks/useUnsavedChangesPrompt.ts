import { useEffect } from 'react';
import { useBlocker, type Blocker } from 'react-router';

/**
 * Попередження про незбережену форму:
 *  - внутрішня навігація — через useBlocker (Data Router);
 *  - закриття вкладки/F5 — через beforeunload з cleanup.
 * Коли when=false (після успішного save), блокування знімається.
 */
export function useUnsavedChangesPrompt(when: boolean): Blocker {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => when && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!when) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [when]);

  return blocker;
}

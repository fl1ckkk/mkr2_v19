import type { RootState } from './store';

export const SELECTION_KEY = 'v19-react-selection';
export const ROLE_KEY = 'v19-react-role';

/** Синхронне читання до створення store: немає «мигання» і подвійного effect у Strict Mode. */
export function loadPersistedState(): Partial<RootState> {
  try {
    const ids = JSON.parse(localStorage.getItem(SELECTION_KEY) ?? '[]') as unknown;
    const role = localStorage.getItem(ROLE_KEY);
    return {
      selection: { ids: Array.isArray(ids) ? [...new Set(ids.filter((x): x is string => typeof x === 'string'))] : [] },
      demoRole: { role: role === 'editor' ? 'editor' : 'viewer' },
    };
  } catch {
    return {};
  }
}

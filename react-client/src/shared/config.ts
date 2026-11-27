// Єдине місце конфігурації базової адреси API для React-клієнта.
export const API_BASE_URL: string =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://127.0.0.1:4000/api';

export const CATALOG_PAGE_SIZE = 8;
export const SEARCH_DEBOUNCE_MS = 350;

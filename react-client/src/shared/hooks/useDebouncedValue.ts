import { useEffect, useState } from 'react';

/**
 * Повертає значення із затримкою. Таймер очищається в cleanup при кожній зміні
 * та при розмонтуванні — тому старе введення не «доганяє» нове.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

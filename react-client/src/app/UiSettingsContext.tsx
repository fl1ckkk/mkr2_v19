import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

/**
 * Наскрізне налаштування UI (щільність і тема). Це НЕ серверний кеш:
 * тут немає жодних DTO, лише вигляд інтерфейсу.
 */
export type Density = 'comfortable' | 'compact';
export type Theme = 'light' | 'dark';

interface UiSettings {
  density: Density;
  theme: Theme;
  setDensity: (density: Density) => void;
  setTheme: (theme: Theme) => void;
}

const UiSettingsContext = createContext<UiSettings | null>(null);
const STORAGE_KEY = 'v19-react-ui';

function readStored(): { density: Density; theme: Theme } {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<{ density: Density; theme: Theme }>;
    return {
      density: parsed.density === 'compact' ? 'compact' : 'comfortable',
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
    };
  } catch {
    return { density: 'comfortable', theme: 'light' };
  }
}

export function UiSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(readStored);

  // Зовнішня синхронізація: атрибути <html> і localStorage.
  useEffect(() => {
    document.documentElement.dataset.density = settings.density;
    document.documentElement.dataset.theme = settings.theme;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      /* приватний режим: налаштування просто не збережеться */
    }
  }, [settings]);

  const value = useMemo<UiSettings>(
    () => ({
      ...settings,
      setDensity: (density) => setSettings((s) => ({ ...s, density })),
      setTheme: (theme) => setSettings((s) => ({ ...s, theme })),
    }),
    [settings],
  );

  return <UiSettingsContext.Provider value={value}>{children}</UiSettingsContext.Provider>;
}

export function useUiSettings(): UiSettings {
  const context = useContext(UiSettingsContext);
  if (!context) throw new Error('useUiSettings потрібно викликати всередині UiSettingsProvider');
  return context;
}

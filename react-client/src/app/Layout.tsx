import { useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigation } from 'react-router';
import { useAppDispatch, useAppSelector } from './hooks';
import { useUiSettings } from './UiSettingsContext';
import { selectDemoRole, setDemoRole } from '../features/selection/demoRoleSlice';
import { selectSelectedCount, selectSelectedIds } from '../features/selection/selectionSlice';
import type { DemoRole } from '../shared/types';

import { ROLE_KEY, SELECTION_KEY } from './persist';

export function Layout() {
  const dispatch = useAppDispatch();
  const role = useAppSelector(selectDemoRole);
  const selectedIds = useAppSelector(selectSelectedIds);
  const selectedCount = useAppSelector(selectSelectedCount);
  const navigation = useNavigation();
  const location = useLocation();
  const { density, setDensity, theme, setTheme } = useUiSettings();
  const denied = (location.state as { denied?: string } | null)?.denied;

  // Зовнішня синхронізація клієнтського стану з localStorage (відновлення — у persist.ts до створення store).
  useEffect(() => {
    try {
      localStorage.setItem(SELECTION_KEY, JSON.stringify(selectedIds));
      localStorage.setItem(ROLE_KEY, role);
    } catch {
      /* ignore */
    }
  }, [selectedIds, role]);

  return (
    <div className="app">
      <a className="skip" href="#main">Перейти до вмісту</a>
      <header className="topbar">
        <strong className="brand">🎨 Майстерня творчості <small>React</small></strong>
        <nav aria-label="Головна навігація">
          <ul>
            <li><NavLink to="/" end>Огляд</NavLink></li>
            <li><NavLink to="/catalog">Каталог</NavLink></li>
            <li><NavLink to="/requests">Бронювання</NavLink></li>
            {role === 'editor' && <li><NavLink to="/admin/resources/new">+ Нове заняття</NavLink></li>}
          </ul>
        </nav>
        <div className="row settings">
          <span className="badge" aria-label={`В обраному: ${selectedCount}`}>★ {selectedCount}</span>
          <label>
            Демо-роль{' '}
            <select value={role} onChange={(e) => dispatch(setDemoRole(e.target.value as DemoRole))}>
              <option value="viewer">viewer</option>
              <option value="editor">editor</option>
            </select>
          </label>
          <label>
            Щільність{' '}
            <select value={density} onChange={(e) => setDensity(e.target.value as 'comfortable' | 'compact')}>
              <option value="comfortable">звичайна</option>
              <option value="compact">компактна</option>
            </select>
          </label>
          <button type="button" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} aria-pressed={theme === 'dark'}>
            {theme === 'light' ? '🌙 Темна' : '☀ Світла'}
          </button>
        </div>
      </header>
      {navigation.state === 'loading' && (
        <div className="route-progress" role="status">Завантаження розділу…</div>
      )}
      <main id="main" tabIndex={-1}>
        {denied && (
          <div className="status status--info" role="alert">
            <strong>ℹ Редактор доступний лише для демо-ролі editor.</strong> Ви намагалися відкрити {denied}. Перемкніть роль угорі (це навчальна імітація, сервер перевіряє заголовок сам).
          </div>
        )}
        <Outlet />
      </main>
      <footer className="muted foot">Навчальні вигадані дані · API: Starter_API, варіант 19 · Час показано в зоні браузера, фільтри дат — UTC</footer>
    </div>
  );
}

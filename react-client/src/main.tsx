import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { RouterProvider } from 'react-router/dom';
import { makeStore } from './app/store';
import { loadPersistedState } from './app/persist';
import { createAppRouter } from './app/router';
import { UiSettingsProvider } from './app/UiSettingsContext';
import './styles.css';

const store = makeStore(loadPersistedState());
const router = createAppRouter();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <UiSettingsProvider>
        <RouterProvider router={router} />
      </UiSettingsProvider>
    </Provider>
  </StrictMode>,
);

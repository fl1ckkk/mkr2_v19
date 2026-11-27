import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import { api } from '../shared/api';
import { selectionSlice } from '../features/selection/selectionSlice';
import { demoRoleSlice } from '../features/selection/demoRoleSlice';

const rootReducer = combineReducers({
  [api.reducerPath]: api.reducer,
  selection: selectionSlice.reducer,
  demoRole: demoRoleSlice.reducer,
});

export type RootState = ReturnType<typeof rootReducer>;

export function makeStore(preloadedState?: Partial<RootState>) {
  const store = configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: (getDefault) => getDefault().concat(api.middleware),
  });
  setupListeners(store.dispatch);
  return store;
}

export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore['dispatch'];

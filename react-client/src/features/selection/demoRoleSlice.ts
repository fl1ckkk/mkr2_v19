import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { DemoRole } from '../../shared/types';
import type { RootState } from '../../app/store';

/**
 * Навчальна демо-роль. Потрібна в store, бо prepareHeaders RTK Query читає її для X-Demo-Role.
 * ЦЕ НЕ АВТОРИЗАЦІЯ: заголовок підробляється, справжні права перевіряє сервер.
 */
export const demoRoleSlice = createSlice({
  name: 'demoRole',
  initialState: { role: 'viewer' as DemoRole },
  reducers: {
    setDemoRole(state, action: PayloadAction<DemoRole>) {
      state.role = action.payload;
    },
  },
});

export const { setDemoRole } = demoRoleSlice.actions;
export const selectDemoRole = (state: RootState) => state.demoRole.role;
export const selectIsEditor = (state: RootState) => state.demoRole.role === 'editor';

import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';

/**
 * Клієнтський стан «Обране»: лише масив ID ресурсів.
 * Серверні об'єкти (ціна, залишок) тут НЕ копіюються — їх власник RTK Query.
 */
export interface SelectionState {
  ids: string[];
}

const initialState: SelectionState = { ids: [] };

export const selectionSlice = createSlice({
  name: 'selection',
  initialState,
  reducers: {
    // Immer: «мутуючий» синтаксис записується в чернетку, а Immer створює новий незмінний стан.
    toggleSelected(state, action: PayloadAction<string>) {
      const index = state.ids.indexOf(action.payload);
      if (index >= 0) state.ids.splice(index, 1);
      else state.ids.push(action.payload);
    },
    removeSelected(state, action: PayloadAction<string>) {
      state.ids = state.ids.filter((id) => id !== action.payload);
    },
    clearSelection(state) {
      state.ids = [];
    },
    hydrateSelection(_state, action: PayloadAction<string[]>) {
      return { ids: [...new Set(action.payload)] };
    },
  },
});

export const { toggleSelected, removeSelected, clearSelection, hydrateSelection } = selectionSlice.actions;

export const selectSelectedIds = (state: RootState) => state.selection.ids;
export const selectSelectedCount = (state: RootState) => state.selection.ids.length;
export const selectIsSelected = (state: RootState, id: string) => state.selection.ids.includes(id);

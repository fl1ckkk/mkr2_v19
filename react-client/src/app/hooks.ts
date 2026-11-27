import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from './store';

// Типізовані hooks доступу до store.
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();

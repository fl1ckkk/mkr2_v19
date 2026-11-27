import { useState } from 'react';
import { useCancelRequestMutation } from '../../shared/api';
import { toAppError } from '../../shared/domain';
import type { AppError, BookingRequest } from '../../shared/types';

/**
 * Спільна логіка контрольованого скасування для списку і detail.
 * Клієнт не змінює available сам: після відповіді RTK Query інвалідує Resource/Request/Summary.
 */
export function useCancelRequest() {
  const [cancel, state] = useCancelRequestMutation();
  const [target, setTarget] = useState<BookingRequest | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const confirm = async () => {
    if (!target) return;
    setError(null);
    try {
      const result = await cancel({ id: target.id, resourceId: target.resourceId }).unwrap();
      setNotice(
        target.status === 'Cancelled'
          ? `Заявка ${result.id} вже була скасована — залишок повторно не збільшено.`
          : `Заявку ${result.id} скасовано, ${result.quantity} місць повернуто API.`,
      );
    } catch (e) {
      setError(toAppError(e));
    } finally {
      setTarget(null);
    }
  };

  return { target, ask: setTarget, close: () => setTarget(null), confirm, busy: state.isLoading, error, notice };
}

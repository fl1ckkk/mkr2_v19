import { Injectable, inject } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { DataSyncService } from '../../core/data-sync.service';
import type { BookingRequest } from '../../core/models';

export interface CancelOutcome {
  request: BookingRequest;
  /** true, якщо до натискання заявка вже була Cancelled (повторне скасування). */
  alreadyCancelled: boolean;
}

/**
 * Скасування бронювання. Сервіс НЕ додає quantity до available локально:
 * повторна відповідь Cancelled подвоїла б повернення місць. Натомість після
 * відповіді API позначається зміна даних і екрани перечитують Resource/Request/summary.
 */
@Injectable({ providedIn: 'root' })
export class BookingActionsService {
  private readonly api = inject(ApiService);
  private readonly sync = inject(DataSyncService);

  cancel(request: BookingRequest): Observable<CancelOutcome> {
    return this.api.cancelRequest(request.id).pipe(
      map((result) => ({ request: result, alreadyCancelled: request.status === 'Cancelled' })),
      tap(() => this.sync.notifyChanged()),
    );
  }
}

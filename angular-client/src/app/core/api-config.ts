import { InjectionToken } from '@angular/core';
import { environment } from '../../environments/environment';

/** Базова адреса API як DI-токен: у тестах її легко підмінити. */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => environment.apiBaseUrl,
});

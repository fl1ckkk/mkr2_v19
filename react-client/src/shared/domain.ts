// Чисті правила предметної області. Не залежать від React, тому легко тестуються.
import type { AppError, Difficulty, RequestStatus } from './types';

export const LIMITS = {
  priceMinorMax: 100_000_000,
  availableMax: 10_000,
  quantityMax: 10_000,
  titleMin: 2,
  titleMax: 120,
  descriptionMax: 2000,
  tagsMax: 5,
  tagMin: 1,
  tagMax: 24,
} as const;

export const DIFFICULTIES: readonly Difficulty[] = ['Beginner', 'Intermediate', 'Advanced'];

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  Beginner: 'Початковий',
  Intermediate: 'Середній',
  Advanced: 'Просунутий',
};

export const STATUS_LABELS: Record<RequestStatus, string> = {
  Active: 'Активне',
  Cancelled: 'Скасоване',
};

export function isDifficulty(value: unknown): value is Difficulty {
  return typeof value === 'string' && (DIFFICULTIES as readonly string[]).includes(value);
}

// ---------- Гроші: тільки цілі копійки ----------

const moneyFormatter = new Intl.NumberFormat('uk-UA', {
  style: 'currency',
  currency: 'UAH',
  minimumFractionDigits: 2,
});

/** 15900 → «159,00 грн». Нуль показується явно як «Безкоштовно (0,00 грн)». */
export function formatMinor(minor: number): string {
  const text = moneyFormatter.format(minor / 100);
  return minor === 0 ? `Безкоштовно (${text})` : text;
}

/**
 * Явне перетворення суми з форми (гривні, максимум 2 знаки) у цілі копійки.
 * Без арифметики з плаваючою крапкою: "159.5" → 15950, "0" → 0.
 * Повертає null для некоректного або від'ємного значення.
 */
export function uahToMinor(input: string): number | null {
  const text = input.trim().replace(',', '.');
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return null;
  const whole = Number(match[1]);
  const fraction = Number((match[2] ?? '').padEnd(2, '0'));
  const minor = whole * 100 + fraction;
  return Number.isSafeInteger(minor) ? minor : null;
}

/** 15950 → "159.50" для поля форми. */
export function minorToUahInput(minor: number): string {
  const whole = Math.trunc(minor / 100);
  const fraction = String(minor % 100).padStart(2, '0');
  return `${whole}.${fraction}`;
}

/**
 * Попередня вартість заявки: quantity × priceMinor у цілих копійках.
 * Повертає null, якщо кількість некоректна. Остаточну суму завжди повертає API.
 */
export function estimateTotalMinor(quantity: number, priceMinor: number): number | null {
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > LIMITS.quantityMax) return null;
  if (!Number.isSafeInteger(priceMinor) || priceMinor < 0) return null;
  return quantity * priceMinor;
}

/** Строгий розбір цілого з рядка: "4" → 4, "4.5" / "" / "1e2" → null. */
export function parseStrictInt(text: string): number | null {
  if (!/^\d{1,9}$/.test(text.trim())) return null;
  const value = Number(text.trim());
  return Number.isSafeInteger(value) ? value : null;
}

// ---------- Теги ----------

/**
 * Перевірка тегів за контрактом: 0..5, trim, 1..24 символи, дублі без урахування регістру.
 * Повертає помилку для кожного індексу та загальну помилку списку.
 */
export function validateTags(raw: readonly string[]): { list?: string; items: Record<number, string> } {
  const items: Record<number, string> = {};
  let list: string | undefined;
  if (raw.length > LIMITS.tagsMax) list = `Не більше ${LIMITS.tagsMax} тегів.`;
  const seen = new Map<string, number>();
  raw.forEach((tag, index) => {
    const trimmed = tag.trim();
    if (trimmed.length < LIMITS.tagMin) {
      items[index] = 'Тег не може бути порожнім.';
      return;
    }
    if (trimmed.length > LIMITS.tagMax) {
      items[index] = `Тег має містити до ${LIMITS.tagMax} символів.`;
      return;
    }
    const key = trimmed.toLocaleLowerCase('uk-UA');
    const first = seen.get(key);
    if (first !== undefined) items[index] = `Дубль тегу №${first + 1} (регістр не враховується).`;
    else seen.set(key, index);
  });
  return { list, items };
}

export function normalizeTags(raw: readonly string[]): string[] {
  return raw.map((tag) => tag.trim());
}

// ---------- Дата й час ----------

export const LOCAL_TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

const pad = (value: number) => String(value).padStart(2, '0');

/**
 * Значення <input type="datetime-local"> ("2026-12-01T10:00") у локальній зоні браузера
 * → ISO 8601 з offset і секундами ("2026-12-01T10:00:00+02:00"), як вимагає API.
 */
export function localInputToIso(local: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!match) return null;
  const [, y, mo, d, h, mi] = match.map(Number) as [number, number, number, number, number, number];
  const date = new Date(y, mo - 1, d, h, mi, 0, 0);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  const offsetMin = -date.getTimezoneOffset();
  const sign = offsetMin >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMin);
  return `${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${pad(mi)}:00${sign}${pad(Math.trunc(abs / 60))}:${pad(abs % 60)}`;
}

/** ISO від API ("2026-12-01T07:00:00.000Z") → значення datetime-local у локальній зоні. */
export function isoToLocalInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const dateTimeFormatter = new Intl.DateTimeFormat('uk-UA', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

/** Відображення моменту часу з позначенням зони, напр. «1 груд. 2026 р., 09:00 (Europe/Kyiv)». */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${dateTimeFormatter.format(date)} (${LOCAL_TIME_ZONE})`;
}

/** Той самий момент в UTC — для підказки та звірки з фільтром dateFrom/dateTo. */
export function formatUtc(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

/** Календарна дата YYYY-MM-DD, перевірена на існування (2026-02-30 → false). */
export function isCalendarDate(text: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return false;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

// ---------- Помилки ----------

/**
 * Перетворює помилку fetchBaseQuery / мережі у єдиний AppError.
 * Межа інтеграції: тип помилки RTK Query — unknown, тому перевіряємо структуру вручну.
 */
export function toAppError(error: unknown): AppError {
  if (error && typeof error === 'object' && 'status' in error) {
    const status = (error as { status: unknown }).status;
    const data = (error as { data?: unknown }).data;
    if (typeof status === 'number') {
      const body = data as { error?: { code?: string; message?: string; fields?: Record<string, string> } } | undefined;
      return {
        status,
        code: body?.error?.code ?? `HTTP_${status}`,
        message: body?.error?.message ?? `Сервер повернув помилку ${status}.`,
        fields: body?.error?.fields ?? {},
      };
    }
    return {
      status: 'NETWORK',
      code: String(status),
      message: 'Немає відповіді від API. Перевірте, чи запущено сервер, і спробуйте ще раз.',
      fields: {},
    };
  }
  return { status: 'NETWORK', code: 'UNKNOWN', message: 'Невідома помилка.', fields: {} };
}

/** Відповідь була невизначеною: сервер міг виконати POST, тому повторюємо лише з тим самим ключем. */
export function isUncertainOutcome(error: AppError): boolean {
  return error.status === 'NETWORK' || (typeof error.status === 'number' && error.status >= 500);
}

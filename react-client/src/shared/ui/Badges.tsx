import { DIFFICULTY_LABELS, STATUS_LABELS } from '../domain';
import type { Difficulty, RequestStatus } from '../types';

export function DifficultyBadge({ value }: { value: Difficulty }) {
  return (
    <span className={`badge badge--${value.toLowerCase()}`} title={value}>
      Складність: {DIFFICULTY_LABELS[value]}
    </span>
  );
}

export function StatusBadge({ status }: { status: RequestStatus }) {
  return (
    <span className={`badge badge--${status === 'Active' ? 'ok' : 'muted'}`}>
      <span aria-hidden="true">{status === 'Active' ? '● ' : '⊘ '}</span>
      {STATUS_LABELS[status]}
    </span>
  );
}

export function AvailabilityBadge({ available, unit = 'місць' }: { available: number; unit?: string }) {
  const level = available === 0 ? 'none' : available <= 2 ? 'low' : 'ok';
  const text = available === 0 ? 'Місць немає' : available <= 2 ? `Мало: ${available} ${unit}` : `Вільно: ${available} ${unit}`;
  return (
    <span className={`badge badge--avail-${level}`}>
      <span aria-hidden="true">{level === 'none' ? '⛔ ' : level === 'low' ? '⚠ ' : '✓ '}</span>
      {text}
    </span>
  );
}

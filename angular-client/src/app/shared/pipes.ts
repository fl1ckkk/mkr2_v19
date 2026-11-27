import { Pipe, PipeTransform } from '@angular/core';
import { DIFFICULTY_LABELS, formatDateTime, formatMinor, isDifficulty } from '../core/domain';

/** Pure pipe: enum складності → український підпис. Перераховується лише при зміні вхідного значення. */
@Pipe({ name: 'difficultyLabel' })
export class DifficultyLabelPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return isDifficulty(value) ? DIFFICULTY_LABELS[value] : '—';
  }
}

/** Pure pipe: цілі копійки → «159,00 грн» / «Безкоштовно (0,00 грн)». */
@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(minor: number | null | undefined): string {
    return minor === null || minor === undefined ? '—' : formatMinor(minor);
  }
}

/** ISO → локальний час із назвою зони. */
@Pipe({ name: 'localDateTime' })
export class LocalDateTimePipe implements PipeTransform {
  transform(iso: string | null | undefined): string {
    return iso ? formatDateTime(iso) : '—';
  }
}

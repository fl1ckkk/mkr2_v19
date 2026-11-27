import { describe, expect, it } from 'vitest';
import { estimateTotalMinor, localInputToIso, isoToLocalInput, uahToMinor, validateTags, formatMinor } from './domain';
import { selectSelectedCount, selectionSlice, toggleSelected } from '../features/selection/selectionSlice';
import type { RootState } from '../app/store';

// R-T01: чисте обчислення суми та selector добірки на межах.
describe('R-T01 сума в копійках і selector добірки', () => {
  it('рахує quantity × priceMinor у цілих копійках, включно з нульовою ціною та межами', () => {
    expect(estimateTotalMinor(4, 15900)).toBe(63600);
    expect(estimateTotalMinor(1, 0)).toBe(0);
    expect(estimateTotalMinor(10000, 100_000_000)).toBe(1_000_000_000_000);
    expect(estimateTotalMinor(0, 15900)).toBeNull();
    expect(estimateTotalMinor(10001, 100)).toBeNull();
    expect(estimateTotalMinor(1.5, 100)).toBeNull();
    expect(formatMinor(0)).toMatch(/^Безкоштовно/);
  });

  it('перетворює гривні з форми в копійки без похибки float', () => {
    expect(uahToMinor('0.1')).toBe(10);
    expect(uahToMinor('159,5')).toBe(15950);
    expect(uahToMinor('0')).toBe(0);
    expect(uahToMinor('-1')).toBeNull();
    expect(uahToMinor('1.234')).toBeNull();
  });

  it('selector кількості змінюється після toggle і не дублює ID', () => {
    let selection = selectionSlice.reducer(undefined, toggleSelected('res-01'));
    selection = selectionSlice.reducer(selection, toggleSelected('res-02'));
    const state = { selection } as RootState;
    expect(selectSelectedCount(state)).toBe(2);
    selection = selectionSlice.reducer(selection, toggleSelected('res-01'));
    expect(selectSelectedCount({ selection } as RootState)).toBe(1);
    expect(selection.ids).toEqual(['res-02']);
  });

  it('теги: порожній, шостий і пара «Web»/« web » відхиляються', () => {
    const result = validateTags(['Web', ' web ', '   ', 'a', 'b', 'c']);
    expect(result.list).toMatch(/Не більше 5/);
    expect(result.items[1]).toMatch(/Дубль тегу №1/);
    expect(result.items[2]).toMatch(/порожнім/);
    expect(validateTags(['Кераміка', 'x'.repeat(24)]).items).toEqual({});
  });

  it('startsAt: локальний час Europe/Kyiv → ISO з offset і назад без зсуву', () => {
    expect(localInputToIso('2026-12-01T09:00')).toBe('2026-12-01T09:00:00+02:00');
    expect(localInputToIso('2026-02-30T09:00')).toBeNull();
    expect(isoToLocalInput('2026-12-01T07:00:00.000Z')).toBe('2026-12-01T09:00');
  });
});

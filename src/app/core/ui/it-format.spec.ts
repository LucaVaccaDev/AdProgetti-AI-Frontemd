import { describe, expect, it } from 'vitest';
import { formatAmount, formatDateLong, formatDayMonth, formatEuro, greeting } from './it-format';
import { initialsOf } from './initials';

describe('italian formatting', () => {
  it('formats the long date with a capital first letter', () => {
    expect(formatDateLong(new Date(2026, 10, 2))).toBe('Lunedì 2 novembre 2026');
  });
  it('formats euro amounts', () => {
    expect(formatEuro(186400)).toBe('186.400 €');
  });
  it('picks the greeting from the hour', () => {
    expect(greeting(new Date(2026, 10, 2, 9))).toBe('Buongiorno');
    expect(greeting(new Date(2026, 10, 2, 15))).toBe('Buon pomeriggio');
    expect(greeting(new Date(2026, 10, 2, 19))).toBe('Buonasera');
  });
  it('builds initials', () => {
    expect(initialsOf('Giuseppe Mattera')).toBe('GM');
    expect(initialsOf('')).toBe('?');
  });
});

describe('tender formatting', () => {
  it('writes amounts as in the screens: euro first, "mln" from one million', () => {
    expect(formatAmount(184300)).toBe('€ 184.300');
    expect(formatAmount(61000)).toBe('€ 61.000');
    expect(formatAmount(1200000)).toBe('€ 1,2 mln');
    expect(formatAmount(2100000, false)).toBe('€ 2.100.000');
  });

  it('writes a date as day/month without time zone shifts', () => {
    expect(formatDayMonth('2026-11-28')).toBe('28/11');
    expect(formatDayMonth('2026-12-02')).toBe('02/12');
  });
});

import { describe, expect, it } from 'vitest';
import { formatDateLong, formatEuro, greeting } from './it-format';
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

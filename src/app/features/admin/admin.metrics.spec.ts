import { describe, expect, it } from 'vitest';
import { AiUsageRow } from '../../core/system/system.service';
import { lastAccessLabel, weeklyUsage } from './admin.metrics';

const row = (day: string, count: number, outcome = 'OK'): AiUsageRow => ({ day, function: 'ANALYSIS', model: 'm', outcome, count, totalLatencyMs: 0, promptTokens: 0, completionTokens: 0 });

describe('weeklyUsage', () => {
  it('sums the last 7 days and the 7 before, counting what is not OK as failed', () => {
    const u = weeklyUsage([row('2026-11-11', 5), row('2026-11-05', 3, 'DA_VERIFICARE'), row('2026-11-04', 10), row('2026-10-29', 2)], '2026-11-11');
    expect(u).toMatchObject({ requests: 8, failed: 3, previousRequests: 12, previousFailed: 0, hasPreviousWeek: true });
  });

  it('offers no comparison when the data does not reach back two weeks', () => {
    expect(weeklyUsage([row('2026-11-10', 4)], '2026-11-11').hasPreviousWeek).toBe(false);
    expect(weeklyUsage([], '2026-11-11')).toMatchObject({ requests: 0, hasPreviousWeek: false });
  });
});

describe('lastAccessLabel', () => {
  const now = new Date('2026-11-11T15:00:00Z');
  it('says never, today, yesterday or the date', () => {
    expect(lastAccessLabel(null, now)).toBe('Mai');
    expect(lastAccessLabel('2026-11-11T13:30:00Z', now)).toBe('Oggi 14:30');
    expect(lastAccessLabel('2026-11-10T17:40:00Z', now)).toBe('Ieri 18:40');
    expect(lastAccessLabel('2026-11-05T10:00:00Z', now)).toBe('5 nov');
  });
});

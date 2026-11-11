import { AiUsageRow } from '../../core/system/system.service';

export interface WeeklyUsage {
  requests: number;
  failed: number;
  previousRequests: number;
  previousFailed: number;
}

const DAY_MS = 86_400_000;
const dayStart = (iso: string): number => Date.parse(`${iso}T00:00:00Z`);

/**
 * Requests of the last 7 days (today included) against the 7 days before. The comparison is offered only when the
 * Edge has reported data going back at least 14 days (`hasPreviousWeek`): otherwise "0" would be an invention.
 */
export function weeklyUsage(rows: readonly AiUsageRow[], today: string): WeeklyUsage & { hasPreviousWeek: boolean } {
  const end = dayStart(today);
  const result = { requests: 0, failed: 0, previousRequests: 0, previousFailed: 0, hasPreviousWeek: false };
  const oldest = rows.reduce((min, r) => Math.min(min, dayStart(r.day)), Number.POSITIVE_INFINITY);
  result.hasPreviousWeek = rows.length > 0 && oldest <= end - 13 * DAY_MS;
  for (const r of rows) {
    const age = Math.floor((end - dayStart(r.day)) / DAY_MS);
    const failed = r.outcome === 'OK' ? 0 : r.count;
    if (age >= 0 && age < 7) {
      result.requests += r.count;
      result.failed += failed;
    } else if (age >= 7 && age < 14) {
      result.previousRequests += r.count;
      result.previousFailed += failed;
    }
  }
  return result;
}

/** "Mai", "Oggi 14:30", "Ieri 18:40" or "5 nov". Times in the studio's time zone. */
export function lastAccessLabel(iso: string | null | undefined, now: Date): string {
  if (!iso) return 'Mai';
  const at = new Date(iso);
  const zone = { timeZone: 'Europe/Rome' } as const;
  const day = (d: Date) => d.toLocaleDateString('sv-SE', zone);
  const time = at.toLocaleTimeString('it-IT', { ...zone, hour: '2-digit', minute: '2-digit' });
  if (day(at) === day(now)) return `Oggi ${time}`;
  if (day(at) === day(new Date(now.getTime() - DAY_MS))) return `Ieri ${time}`;
  return at.toLocaleDateString('it-IT', { ...zone, day: 'numeric', month: 'short' });
}

/** Feasibility indicator rule, capitolato Allegato F.2 and docs/GRAFICA.md §5.8. Pure code: the colour is never decided by the AI. */
export type FeasibilityState = 'ok' | 'warn' | 'ko' | 'reported' | 'unknown';

export interface FeasibilityInput {
  /** 0–100, or null when the analysis has not produced a value yet. */
  percent: number | null;
  /** Tender signalled by a company (integrated procurement entered by hand). */
  reported?: boolean;
  /** A requirement is missing and an RTP is needed. */
  rtpRequired?: boolean;
  /** Another blocking issue: unresolved HIGH criticality, expired mandatory document, incomplete analysis. */
  blocking?: boolean;
  /** Administrator-configurable threshold, 75 by default. */
  threshold?: number;
}

export const DEFAULT_FEASIBILITY_THRESHOLD = 75;

export function feasibilityState(i: FeasibilityInput): FeasibilityState {
  if (i.reported) return 'reported';
  if (i.rtpRequired || i.blocking) return 'ko';
  if (i.percent === null || Number.isNaN(i.percent)) return 'unknown';
  return i.percent >= (i.threshold ?? DEFAULT_FEASIBILITY_THRESHOLD) ? 'ok' : 'warn';
}

/** Soft background token of the top part of a tender card (GRAFICA §5.8). */
export const FEASIBILITY_TINT: Record<FeasibilityState, string> = {
  ok: 'var(--tint-green)',
  warn: 'var(--tint-yellow)',
  ko: 'var(--tint-red)',
  reported: 'var(--tint-green)',
  unknown: 'var(--tint-blue)',
};

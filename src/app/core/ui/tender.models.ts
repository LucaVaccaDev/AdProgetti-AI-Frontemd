import { FeasibilityState } from './feasibility';

export type TenderCategory = 'COMPATIBLE' | 'TO_VERIFY' | 'DISCARDED';
export type HistoricalProbability = 'ALTA' | 'MEDIA' | 'BASSA' | 'DATI_INSUFFICIENTI';

/** A monitored tender as the Hub projects it (docs/MENU_E_PAGINE.md §5.1). Read-only on the web. */
export interface Tender {
  id: string;
  /** Type label shown in the blue pill: "OEPV", "Prezzo più basso", "Appalto integrato", "Tempo stretto · 6 gg". */
  typeLabel: string;
  /** True for integrated procurement: used by the "Appalti integrati" filter. */
  integrated: boolean;
  category: TenderCategory;
  title: string;
  entity: string;
  /** Services amount in euro, or null when unknown. */
  amount: number | null;
  /** Local date `yyyy-mm-dd`. */
  deadline: string;
  workIds: readonly string[];
  /** Inputs of the feasibility indicator (Allegato F.2). `percent` is null until the analysis has produced it. */
  feasibility: { percent: number | null; reported?: boolean; rtpRequired?: boolean; blocking?: boolean };
  /** The missing requirement when an RTP is needed, e.g. "IA.02". */
  rtpRequirement?: string;
  historicalProbability: HistoricalProbability | null;
}

/** Counters of "Stato gare" and the night search box (MENU §5.1). All null/absent until the Hub provides them. */
export interface TenderSummary {
  foundToday: number;
  inAnalysis: number;
  inPreparation: number;
  submitted: number;
  clarification: number;
  night: { publicationsAnalyzed: number; passedPrefilter: number; compatible: number; manualDocuments: number } | null;
}

export const PROBABILITY_LABELS: Record<HistoricalProbability, string> = {
  ALTA: 'Alta',
  MEDIA: 'Media',
  BASSA: 'Bassa',
  DATI_INSUFFICIENTI: 'Dati insuff.',
};

/** Descriptive status label by feasibility state (GRAFICA §5.8). */
export function statusLabel(state: FeasibilityState, rtpRequirement?: string): string {
  switch (state) {
    case 'ok': return 'Fattibile';
    case 'warn': return 'Da valutare';
    case 'ko': return rtpRequirement ? `Serve RTP · ${rtpRequirement}` : 'Criticità bloccante';
    case 'reported': return 'Su segnalazione';
    default: return 'Analisi in corso';
  }
}

import { Injectable, signal } from '@angular/core';
import { Tender, TenderDetail, TenderSummary } from '../ui/tender.models';

/** Where the tenders come from and how fresh they are (public TED notices, collected by the Edge). */
export interface TenderSource {
  name: string;
  /** ISO instant of the last finished sync, or null if it never ran. */
  syncedAt: string | null;
  /** OK, FAILED, RUNNING or NEVER. */
  status: string;
  /** Open tenders known to the Edge (may exceed the ones listed). */
  total: number;
}

/**
 * Monitored tenders as projected by the Hub. Filled by `TendersService` from `/api/tenders` (public TED notices);
 * analysis, requirements and feasibility do not exist yet, so those parts stay empty and the pages say so.
 */
@Injectable({ providedIn: 'root' })
export class TendersStore {
  /** False until the Hub provides tender data. */
  readonly available = signal(false);
  readonly source = signal<TenderSource | null>(null);
  readonly tenders = signal<readonly Tender[]>([]);
  readonly summary = signal<TenderSummary | null>(null);
  /** Full tender sheets by tender id. */
  readonly details = signal<Readonly<Record<string, TenderDetail>>>({});
  /** Feasibility threshold, administrator-configurable (Allegato F.2). */
  readonly threshold = signal(75);
}

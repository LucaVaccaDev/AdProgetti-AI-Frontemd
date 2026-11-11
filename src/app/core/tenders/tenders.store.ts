import { Injectable, signal } from '@angular/core';
import { Tender, TenderSummary } from '../ui/tender.models';

/**
 * Monitored tenders as projected by the Hub. The tender module (ANAC/TED monitoring, analysis, requirements) does not
 * exist yet, so nothing fills this store: pages show an honest empty state. When the module arrives, the Hub API
 * feeds `tenders` and `summary` here and the pages need no change.
 */
@Injectable({ providedIn: 'root' })
export class TendersStore {
  /** False until the Hub provides tender data. */
  readonly available = signal(false);
  readonly tenders = signal<readonly Tender[]>([]);
  readonly summary = signal<TenderSummary | null>(null);
  /** Feasibility threshold, administrator-configurable (Allegato F.2). */
  readonly threshold = signal(75);
}

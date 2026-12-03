import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, map, of, switchMap, tap, throwError } from 'rxjs';
import { Compatibility, Tender, TenderDecision, TenderSummary } from '../ui/tender.models';
import { SystemService, describeFailure } from '../system/system.service';
import { TenderSource, TendersStore } from './tenders.store';

/** Shape of the `tenders.list` projection (libs/contracts TendersListProjection). */
interface TenderDto {
  id: string;
  source: string;
  title: string;
  buyer: string | null;
  amount: number | null;
  currency: string | null;
  deadline: string | null;
  published: string;
  procedure: string | null;
  cpv: string[];
  place: string | null;
  lots: number;
  url: string | null;
  hintUrl?: string | null;
  authorityUrl?: string | null;
  amountBand?: string | null;
  noticeKind?: 'MANIFESTAZIONE_INTERESSE' | 'GARA' | 'CONCORSO' | null;
  decision?: TenderDecision;
  docState?: 'DISPONIBILE' | 'TROPPO_GRANDE' | 'DA_CARICARE';
  docs?: { id: string; name: string; size: number; origin: 'SCARICATO' | 'CARICATO' }[];
  analysis?: 'ANALIZZATA' | 'INCOMPLETA' | 'FALLITA' | null;
  missingReason?: string | null;
  review?: { id: string; name: string; size: number }[] | null;
  /** Summary of the comparison with the studio's requirements: a result only, never the studio's amounts. */
  cig?: string | null;
  cup?: string | null;
  feasibility?: { percent: number | null; rtp: boolean; provisional: boolean; rtpRequirement: string | null; estimated?: boolean } | null;
}

const DOC_STATES = { DISPONIBILE: 'AVAILABLE', TROPPO_GRANDE: 'TOO_LARGE', DA_CARICARE: 'TO_UPLOAD' } as const;

interface TendersResponse {
  available: boolean;
  updatedAt: string | null;
  data: { total: number; sources: TenderSource[]; tenders: TenderDto[] } | null;
}

const PROCEDURES: Readonly<Record<string, string>> = {
  open: 'Procedura aperta',
  restricted: 'Procedura ristretta',
  'neg-w-call': 'Procedura negoziata',
  'comp-dial': 'Dialogo competitivo',
  'comp-tend': 'Procedura competitiva',
  innovation: 'Partenariato per l’innovazione',
};

/** Deadlines closer than this get the "Tempo stretto" label (Allegato E.1). */
export const TIGHT_DAYS = 10;

const DAY_MS = 86_400_000;
const localDate = (instant: Date): string => instant.toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });

/** Maps a projected notice to the card model. What the Edge does not know yet (feasibility) stays unknown. */
export function toTender(d: TenderDto, now: Date): Tender {
  const deadline = d.deadline ? new Date(d.deadline) : null;
  const days = deadline ? Math.ceil((deadline.getTime() - now.getTime()) / DAY_MS) : null;
  // TED sends a code (mapped here); Europaconcorsi already sends a readable label.
  const procedure = (d.procedure && PROCEDURES[d.procedure]) || ((d.source === 'EUROPACONCORSI' || d.source === 'INFORDAT') && d.procedure) || 'Procedura UE';
  return {
    id: d.id,
    typeLabel: days !== null && days <= TIGHT_DAYS ? `Tempo stretto · ${Math.max(days, 0)} gg` : procedure,
    integrated: false,
    category: 'TO_VERIFY',
    title: d.title,
    entity: d.buyer ?? 'Ente non indicato',
    // Only euro amounts are shown: another currency would need a conversion we do not invent.
    amount: d.amount !== null && (d.currency === 'EUR' || d.currency === null) ? d.amount : null,
    deadline: deadline ? localDate(deadline) : '',
    workIds: d.cpv,
    feasibility: { percent: d.feasibility?.percent ?? null, ...(d.feasibility?.rtp ? { rtpRequired: true } : {}) },
    ...(d.feasibility?.rtp && d.feasibility.rtpRequirement ? { rtpRequirement: d.feasibility.rtpRequirement } : {}),
    ...(d.feasibility?.provisional ? { feasibilityProvisional: true } : {}),
    ...(d.feasibility?.estimated ? { feasibilityEstimated: true } : {}),
    ...(d.cig ? { cig: d.cig } : {}),
    ...(d.cup ? { cup: d.cup } : {}),
    ...(d.url ? { url: d.url } : {}),
    ...(d.hintUrl ? { hintUrl: d.hintUrl } : {}),
    ...(d.authorityUrl ? { authorityUrl: d.authorityUrl } : {}),
    ...(d.amountBand ? { amountBand: d.amountBand } : {}),
    ...(d.noticeKind ? { noticeKind: d.noticeKind } : {}),
    publishedOn: d.published,
    source: d.source,
    ...(d.decision ? { decision: d.decision } : {}),
    ...(d.docState ? { documents: { state: DOC_STATES[d.docState] ?? 'TO_UPLOAD', files: d.docs ?? [], analysis: d.analysis ?? null, ...(d.missingReason ? { missingReason: d.missingReason } : {}), ...(d.review?.length ? { review: d.review } : {}) } } : {}),
  };
}

/** Loads the tenders the Edge found (read-only, through the Hub) into `TendersStore`. */
@Injectable({ providedIn: 'root' })
export class TendersService {
  private readonly http = inject(HttpClient);
  private readonly store = inject(TendersStore);
  private readonly system = inject(SystemService);

  /**
   * The requirement-by-requirement comparison of one tender with what the studio can prove. It holds the studio's own
   * amounts, so it is a command answered for this request only (tender manager) and nothing is kept in the browser.
   */
  compatibility(tenderId: string) {
    return this.http.get<{ commandId: string }>(`/api/tenders/${encodeURIComponent(tenderId)}/compatibility`).pipe(
      switchMap((r) => this.system.await<Compatibility>(r.commandId)),
      switchMap((c) =>
        c.status === 'SUCCEEDED' && c.result
          ? of(c.result)
          : throwError(() => new Error(c.errorCode === 'NOT_AVAILABLE'
                ? 'Requisiti non ancora letti completamente per questa gara.'
                : c.errorCode === 'NO_APPROVED_REFERENCES'
                  ? 'Nessuna referenza approvata: approva le referenze per calcolare la fattibilità.'
                  : describeFailure(c))),
      ),
    );
  }

  load() {
    return this.http.get<TendersResponse>('/api/tenders').pipe(
      tap((r) => this.apply(r, new Date())),
      map(() => true),
      // 403 (no tender permission) or Hub down: the page keeps its honest empty state.
      catchError(() => {
        this.store.available.set(false);
        return of(false);
      }),
    );
  }

  /** Accepts or discards a tender for the whole studio; the list is updated only when the Hub confirms. */
  decide(id: string, value: 'ACCEPTED' | 'REJECTED') {
    return this.http.put<TenderDecision>(`/api/tenders/${encodeURIComponent(id)}/decision`, { decision: value }).pipe(
      tap((decision) => this.setDecision(id, decision)),
    );
  }

  /**
   * One kept document of a tender, as a PDF (D-31). The Hub asks the studio and forwards the file without keeping it,
   * so the call can take a few seconds and fails with 503 when the studio is not connected.
   */
  document(tenderId: string, documentId: string, disposition: 'inline' | 'attachment') {
    return this.http.get(`/api/tenders/${encodeURIComponent(tenderId)}/documents/${encodeURIComponent(documentId)}`, {
      params: { disposition },
      responseType: 'blob',
    });
  }

  /**
   * Sends a document by hand (up to 100 MB). The body is the file itself, so the Hub can pass it on to the studio as it
   * arrives; the events carry the progress.
   */
  uploadDocument(tenderId: string, file: File) {
    return this.http.post<{ name: string }>(`/api/tenders/${encodeURIComponent(tenderId)}/documents`, file, {
      params: { name: file.name },
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      reportProgress: true,
      observe: 'events',
    });
  }

  /**
   * Says whether a downloaded file the check could not confirm is the right document (D-74). A signed command to the
   * studio: it completes only when the studio has recorded the judgement.
   */
  reviewDocument(tenderId: string, documentId: string, accepted: boolean) {
    return this.http
      .post<{ commandId: string }>(`/api/tenders/${encodeURIComponent(tenderId)}/documents/${encodeURIComponent(documentId)}/review`, { accepted })
      .pipe(
        switchMap((r) => this.system.await<unknown>(r.commandId)),
        switchMap((c) =>
          c.status === 'SUCCEEDED'
            ? of(true)
            : throwError(() => new Error(c.errorCode === 'NOT_FOUND' ? 'Il file è già stato verificato o non è più disponibile: aggiorna l’elenco.' : describeFailure(c))),
        ),
      );
  }

  /** Takes the decision back (cancels an acceptance, recovers a discarded tender). */
  clear(id: string) {
    return this.http.delete<void>(`/api/tenders/${encodeURIComponent(id)}/decision`).pipe(tap(() => this.setDecision(id, undefined)));
  }

  private setDecision(id: string, decision: TenderDecision | undefined): void {
    this.store.tenders.update((list) =>
      list.map((t) => {
        if (t.id !== id) return t;
        const { decision: _old, ...rest } = t;
        return decision ? { ...rest, decision } : rest;
      }),
    );
  }

  private apply(r: TendersResponse, now: Date): void {
    if (!r.available || !r.data) {
      this.store.available.set(false);
      this.store.sources.set([]);
      return;
    }
    const tenders = r.data.tenders.map((t) => toTender(t, now));
    const today = localDate(now);
    const summary: TenderSummary = {
      foundToday: tenders.filter((t) => t.publishedOn === today).length,
      inAnalysis: null,
      inPreparation: null,
      submitted: null,
      clarification: null,
      night: null,
    };
    this.store.tenders.set(tenders);
    this.store.summary.set(summary);
    this.store.sources.set(r.data.sources);
    this.store.available.set(true);
  }
}

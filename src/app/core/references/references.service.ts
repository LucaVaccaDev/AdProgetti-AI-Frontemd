import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, of, switchMap, throwError } from 'rxjs';
import { CommandView, SystemService, describeFailure } from '../system/system.service';

export type ReferenceStatus = 'DA_APPROVARE' | 'DA_VERIFICARE' | 'APPROVATA' | 'SCARTATA';
export type ReferenceDecision = 'APPROVATA' | 'SCARTATA' | 'DA_APPROVARE';

export interface ReferenceAmount {
  workId: string;
  category: string | null;
  amount: number;
}

export interface Reference {
  id: number;
  cig: string | null;
  place: string | null;
  periodText: string | null;
  periodFrom: string | null;
  periodTo: string | null;
  object: string | null;
  client: string | null;
  role: string | null;
  sharePercent: number | null;
  status: ReferenceStatus;
  issues: string[];
  amounts: ReferenceAmount[];
  totalAmount: number;
}

export interface ReferenceCounts {
  daApprovare: number;
  daVerificare: number;
  approvata: number;
  scartata: number;
}

export interface ReferencesResult {
  items: Reference[];
  counts: ReferenceCounts;
  total: number;
}

export interface SummaryRow {
  workId: string;
  amount: number;
  services: number;
}

export interface SummaryWindow {
  years: number;
  from: string;
  rows: SummaryRow[];
  total: number;
  services: number;
}

export interface ReferencesSummary {
  asOf: string;
  windows: SummaryWindow[];
  approvedWithoutEndDate: number;
}

/** What each issue code of the import means, in words for the user. */
export const ISSUE_LABELS: Readonly<Record<string, string>> = {
  PERIODO_NON_LEGGIBILE: 'Periodo non leggibile nell’Excel',
  PERIODO_DA_VERIFICARE: 'Periodo salvato come data: controllare',
  PERIODO_INCOERENTE: 'Periodo incoerente',
  QUOTA_NON_LEGGIBILE: 'Quota di partecipazione non leggibile',
  OGGETTO_MANCANTE: 'Oggetto mancante',
  COMMITTENTE_MANCANTE: 'Committente mancante',
  NESSUN_IMPORTO: 'Nessun importo per gli ID opera',
  IMPORTO_NON_NUMERICO: 'Un importo non è un numero',
  IMPORTO_NEGATIVO: 'Importo negativo',
  CHIAVE_DUPLICATA: 'Stesso CIG in due colonne',
  MODIFICATA_DOPO_APPROVAZIONE: 'Modificata nell’Excel dopo l’approvazione',
};

const REFERENCE_ERRORS: Readonly<Record<string, string>> = {
  NOT_FOUND: 'Referenza non trovata.',
  NOT_APPROVABLE: 'Questa referenza non si può approvare: correggi i dati nell’Excel e reimporta.',
};

/**
 * References (the studio's past services) are kept by the Edge: every call is a command through the Hub, answered
 * for this request only (the Hub erases the answer after a few minutes). Nothing is stored in the browser.
 */
@Injectable({ providedIn: 'root' })
export class ReferencesService {
  private readonly http = inject(HttpClient);
  private readonly system = inject(SystemService);

  list(status: ReferenceStatus | null, offset: number, limit: number): Observable<ReferencesResult> {
    let params = new HttpParams().set('offset', offset).set('limit', limit);
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<{ commandId: string }>('/api/references', { params }).pipe(
      switchMap((r) => this.system.await<ReferencesResult>(r.commandId)),
      switchMap((c) => this.result(c)),
    );
  }

  /** Amounts of the approved references per work id over 3, 5 and 10 years back from today (or `asOf`). */
  summary(asOf?: string): Observable<ReferencesSummary> {
    const params = asOf ? new HttpParams().set('asOf', asOf) : new HttpParams();
    return this.http.get<{ commandId: string }>('/api/references/summary', { params }).pipe(
      switchMap((r) => this.system.await<ReferencesSummary>(r.commandId)),
      switchMap((c) => {
        if (c.status === 'SUCCEEDED' && c.result) {
          return of(c.result);
        }
        return throwError(() => new Error((c.errorCode && REFERENCE_ERRORS[c.errorCode]) || describeFailure(c)));
      }),
    );
  }

  decide(id: number, decision: ReferenceDecision): Observable<Reference> {
    return this.http.put<{ commandId: string }>(`/api/references/${id}/decision`, { decision }).pipe(
      switchMap((r) => this.system.await<ReferencesResult>(r.commandId)),
      switchMap((c) => this.result(c)),
      map((r) => r.items[0]),
    );
  }

  private result(c: CommandView<ReferencesResult>): Observable<ReferencesResult> {
    if (c.status === 'SUCCEEDED' && c.result) {
      return new Observable((s) => {
        s.next(c.result as ReferencesResult);
        s.complete();
      });
    }
    return throwError(() => new Error((c.errorCode && REFERENCE_ERRORS[c.errorCode]) || describeFailure(c)));
  }
}

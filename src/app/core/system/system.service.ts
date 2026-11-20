import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, filter, map, switchMap, take, takeWhile, timer } from 'rxjs';

export type ServiceState = 'UP' | 'DOWN' | 'DEGRADED' | 'NOT_CONFIGURED';

export interface ServiceStatus {
  name: string;
  state: ServiceState;
  detail: string | null;
}

export interface SystemStatus {
  edgeConnected: boolean;
  edgeLastSeenAt: string | null;
  edgeVersion: string | null;
  edgeServices: ServiceStatus[];
}

export type AiFunction = 'CLASSIFICATION' | 'EXTRACTION' | 'ANALYSIS' | 'DRAFTING' | 'IMAGES' | 'EMBEDDING';

export interface AiModel {
  name: string;
  sizeBytes: number;
  memoryBytes: number;
  loaded: boolean;
}

export interface AiModelsData {
  models: AiModel[];
  assignments: Partial<Record<AiFunction, string>>;
}

export interface AiModelsResponse {
  available: boolean;
  updatedAt: string | null;
  data: AiModelsData | null;
}

export type CommandStatus = 'PENDING' | 'SENT' | 'ACKED' | 'SUCCEEDED' | 'FAILED' | 'REJECTED' | 'EXPIRED';

export interface CommandView<R = unknown> {
  id: string;
  type: string;
  status: CommandStatus;
  result: R | null;
  errorCode: string | null;
}

export interface AiModelTestResult {
  model: string;
  function: AiFunction;
  ok: boolean;
  latencyMs: number;
  tokensPerSecond: number;
  error: string | null;
}

export interface AiModelAssignResult {
  function: AiFunction;
  model: string;
  previousModel: string | null;
}

export interface AiExternalTestResult {
  ok: boolean;
  routedVia: string | null;
  latencyMs: number;
  error: string | null;
}

export interface JobItem {
  id: string;
  type: string;
  status: 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED';
  attempts: number;
  maxAttempts: number;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  errorCode: string | null;
  requestedBy: string | null;
  cancellable: boolean;
}

export interface JobSchedule {
  name: string;
  jobType: string;
  enabled: boolean;
  zone: string;
  times: string[];
  lastSlot: string | null;
}

export interface JobsData {
  counts: { queued: number; running: number; succeededLast24h: number; failedLast24h: number };
  recent: JobItem[];
  schedules: JobSchedule[];
}

export interface JobsResponse {
  available: boolean;
  updatedAt: string | null;
  data: JobsData | null;
}

export interface AiUsageRow {
  /** Local day `yyyy-mm-dd`. */
  day: string;
  function: AiFunction;
  model: string;
  outcome: string;
  count: number;
  totalLatencyMs: number;
  promptTokens: number;
  completionTokens: number;
}

export interface AiUsageResponse {
  available: boolean;
  updatedAt: string | null;
  data: { rows: AiUsageRow[] } | null;
}

export interface NasEntry {
  name: string;
  directory: boolean;
  size: number;
  modifiedAt: string;
}

export interface NasListResult {
  path: string;
  entries: NasEntry[];
  total: number;
  truncated: boolean;
}

export interface DocsHit {
  path: string;
  pageFrom: number;
  pageTo: number;
  snippet: string;
  score: number;
}

export interface DocsStats {
  documents: number;
  indexed: number;
  noText: number;
  failed: number;
  duplicates: number;
  tooLarge: number;
  chunks: number;
  lastRunAt: string | null;
  lastRunStatus: string | null;
}

export interface DocsSearchResult {
  hits: DocsHit[];
  semantic: boolean;
  stats: DocsStats;
}

const TERMINAL: readonly CommandStatus[] = ['SUCCEEDED', 'FAILED', 'REJECTED', 'EXPIRED'];

/** Real state of the studio (Edge) and local AI models, relayed by the Hub. Nothing here is simulated. */
@Injectable({ providedIn: 'root' })
export class SystemService {
  private readonly http = inject(HttpClient);

  status(): Observable<SystemStatus> {
    return this.http.get<SystemStatus>('/api/system/status');
  }

  models(): Observable<AiModelsResponse> {
    return this.http.get<AiModelsResponse>('/api/ai/models');
  }

  /** Usage metadata of the AI (counts only, never contents). */
  usage(): Observable<AiUsageResponse> {
    return this.http.get<AiUsageResponse>('/api/ai/usage');
  }

  refreshModels(): Observable<string> {
    return this.http.post<{ commandId: string }>('/api/ai/models/refresh', {}).pipe(map((r) => r.commandId));
  }

  testModel(model: string, fn: AiFunction): Observable<string> {
    return this.http.post<{ commandId: string }>('/api/ai/models/test', { model, function: fn }).pipe(map((r) => r.commandId));
  }

  assign(fn: AiFunction, model: string): Observable<string> {
    return this.http.put<{ commandId: string }>('/api/ai/assignments', { function: fn, model }).pipe(map((r) => r.commandId));
  }

  /** Fixed harmless test of FreeLLMAPI (external free AI) through the Edge. */
  testExternalAi(): Observable<string> {
    return this.http.post<{ commandId: string }>('/api/ai/external/test', {}).pipe(map((r) => r.commandId));
  }

  jobs(): Observable<JobsResponse> {
    return this.http.get<JobsResponse>('/api/jobs');
  }

  runJob(type: string): Observable<string> {
    return this.http.post<{ commandId: string }>('/api/jobs/run', { type }).pipe(map((r) => r.commandId));
  }

  cancelJob(id: string): Observable<string> {
    return this.http.post<{ commandId: string }>(`/api/jobs/${id}/cancel`, {}).pipe(map((r) => r.commandId));
  }

  /** Read-only listing of a NAS folder through the Edge; an empty path lists the allowed roots. */
  nasList(path: string, offset: number, limit: number): Observable<string> {
    return this.http.post<{ commandId: string }>('/api/nas/list', { path, offset, limit }).pipe(map((r) => r.commandId));
  }

  /** Search in the document index on the Edge; an empty query returns only the state of the index. */
  docsSearch(query: string, limit: number): Observable<string> {
    return this.http.post<{ commandId: string }>('/api/docs/search', { query, limit }).pipe(map((r) => r.commandId));
  }

  /** Polls the command until it reaches a final state (the Edge may be slow or offline: EXPIRED ends it). */
  await<R>(commandId: string, intervalMs = 1000, maxPolls = 180): Observable<CommandView<R>> {
    return timer(0, intervalMs).pipe(
      take(maxPolls),
      switchMap(() => this.http.get<CommandView<R>>(`/api/commands/${commandId}`)),
      takeWhile((c) => !TERMINAL.includes(c.status), true),
      filter((c) => TERMINAL.includes(c.status)),
      take(1),
    );
  }
}

export const AI_FUNCTIONS: readonly { code: AiFunction; label: string }[] = [
  { code: 'CLASSIFICATION', label: 'Classificazione email' },
  { code: 'EXTRACTION', label: 'Estrazione dati' },
  { code: 'ANALYSIS', label: 'Analisi documenti' },
  { code: 'DRAFTING', label: 'Redazione bozze' },
  { code: 'IMAGES', label: 'Immagini' },
  { code: 'EMBEDDING', label: 'Ricerca (embedding)' },
];

/** Why FreeLLMAPI is not (yet) usable: detail codes of the Edge health check and test errors. */
export const EXTERNAL_AI_DETAILS: Readonly<Record<string, string>> = {
  NO_KEY: 'Chiave non ancora inserita nel portachiavi dell’Edge.',
  KEY_REJECTED: 'FreeLLMAPI ha rifiutato la chiave.',
  UNREACHABLE: 'FreeLLMAPI non risponde sul Mac dello studio.',
  NOT_CONFIGURED: 'Non configurato.',
  AUTH: 'FreeLLMAPI ha rifiutato la chiave.',
  PROVIDER_QUOTA: 'Quota gratuita dei provider esaurita.',
  AI_ERROR: 'Errore dei servizi esterni.',
  AI_UNAVAILABLE: 'FreeLLMAPI non risponde sul Mac dello studio.',
  AI_BAD_RESPONSE: 'Risposta non valida dai servizi esterni.',
  BAD_REQUEST: 'Richiesta rifiutata dai servizi esterni.',
};

export const COMMAND_ERRORS: Readonly<Record<string, string>> = {
  MODEL_NOT_INSTALLED: 'Il modello non è installato sul Mac dello studio.',
  AI_UNAVAILABLE: 'L’AI locale non risponde.',
  INVALID_OUTPUT: 'Il modello ha risposto in modo non valido.',
  NOT_ASSIGNED: 'Nessun modello assegnato a questa funzione.',
  NOT_TESTABLE: 'Questa funzione non ha un test rapido.',
  UNSUPPORTED: 'Operazione non supportata.',
  POLICY: 'Operazione non consentita dalle regole dello studio.',
  NOT_ALLOWED: 'Questo tipo di lavoro non si può avviare a mano.',
  NOT_FOUND: 'Lavoro non trovato.',
  ALREADY_FINISHED: 'Il lavoro è già terminato.',
  NOT_CANCELLABLE: 'Questo lavoro non si può annullare mentre è in corso.',
  EXPIRED: 'Lo studio non ha risposto in tempo (non collegato?).',
};

export function describeFailure(c: CommandView): string {
  if (c.status === 'EXPIRED') {
    return COMMAND_ERRORS['EXPIRED'];
  }
  return (c.errorCode && COMMAND_ERRORS[c.errorCode]) || 'Operazione non riuscita.';
}

export const JOB_LABELS: Readonly<Record<string, string>> = {
  SYSTEM_SELFCHECK: 'Controllo del sistema',
  PROTOCOL_RUN: 'Elaborazione del protocollo',
  INDEX_NAS: 'Indicizzazione NAS',
  FETCH_EMAIL: 'Acquisizione email',
  FETCH_PEC: 'Acquisizione PEC',
  CLASSIFY_EMAIL: 'Classificazione email',
  SYNC_EXCEL: 'Sincronizzazione Excel',
  CHECK_TENDERS: 'Controllo gare',
  TENDERS_SYNC: 'Raccolta gare da TED',
  TENDERS_SYNC_EC: 'Raccolta gare da Europaconcorsi',
  TENDERS_SYNC_INFORDAT: 'Raccolta gare da Infordat',
  TENDERS_ENTITY_LINKS: 'Ricerca del sito dell\'ente per le gare Infordat',
  REFERENCES_IMPORT: 'Importazione referenze dello studio',
  TENDER_DOCS_READ: 'Lettura dei disciplinari caricati',
  TENDER_DOCS_FETCH: 'Scarico dei disciplinari delle gare',
  TENDER_DOCS_DISCOVER: 'Ricerca dei disciplinari sui portali degli enti',
};

export const JOB_STATUS_LABELS: Readonly<Record<string, string>> = {
  QUEUED: 'In coda',
  RUNNING: 'In corso',
  SUCCEEDED: 'Riuscito',
  FAILED: 'Fallito',
  CANCELLED: 'Annullato',
};

/** Job types an administrator can start by hand (the Edge keeps its own whitelist and refuses the others). */
export const MANUAL_JOB_TYPES: readonly string[] = ['SYSTEM_SELFCHECK', 'INDEX_NAS', 'TENDERS_SYNC', 'TENDERS_SYNC_EC', 'TENDERS_SYNC_INFORDAT', 'REFERENCES_IMPORT', 'TENDER_DOCS_READ', 'TENDER_DOCS_FETCH', 'TENDER_DOCS_DISCOVER', 'TENDERS_ENTITY_LINKS'];

/** Failures of nas.list; the codes come from the Edge and never contain a path. */
export const NAS_ERRORS: Readonly<Record<string, string>> = {
  INVALID_PATH: 'Percorso non valido.',
  MODE_FORBIDDEN: 'Cartella non consentita.',
  NOT_FOUND: 'Cartella non trovata.',
  NO_PERMISSION: 'Il Mac dello studio non ha il permesso di leggere questa cartella.',
  UNAVAILABLE: 'NAS non raggiungibile.',
  NOT_CONFIGURED: 'NAS non configurato.',
  TOO_MANY_ENTRIES: 'La cartella contiene troppi elementi per essere mostrata.',
  IS_DIRECTORY: 'Percorso non valido.',
  EXPIRED: 'Studio non collegato: lo studio non ha risposto in tempo.',
};

export function describeNasFailure(c: CommandView): string {
  if (c.status === 'EXPIRED') {
    return NAS_ERRORS['EXPIRED'];
  }
  return (c.errorCode && NAS_ERRORS[c.errorCode]) || 'Operazione non riuscita.';
}

import { FeasibilityState } from './feasibility';

/** The studio's decision on a tender: accepted ("partecipiamo") or discarded (recoverable until the deadline). */
export interface TenderDecision {
  value: 'ACCEPTED' | 'REJECTED';
  by: string;
  at: string;
}

export type TenderCategory = 'COMPATIBLE' | 'TO_VERIFY' | 'DISCARDED';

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
  /** True when the percentage depends on turnover that is not confirmed yet (D-26): never shown as certain. */
  feasibilityProvisional?: boolean;
  /** The percentage is an estimate from the base amount, without the tender's documents (D-57): never a verified value. */
  feasibilityEstimated?: boolean;
  /** CIG and CUP read from the tender documents (several, comma separated, when the tender has lots). */
  cig?: string;
  cup?: string;
  /** Where the tender stands against the studio's range of amounts (D-37): IN_FASCIA, ESCLUSA or DA_VERIFICARE. */
  amountBand?: string;
  /** Public notice page (TED, or the publishing portal). When present the card opens it instead of the internal sheet. */
  url?: string;
  /** A likely page of the authority that the Edge could not verify (D-48): shown in the sheet as "not verified", never behind the arrow. */
  hintUrl?: string;
  /** The authority's institutional website (IndicePA, D-68): not the tender's page. */
  authorityUrl?: string;
  /** Where the tender was found: TED or EUROPACONCORSI. */
  source?: string;
  /** MANIFESTAZIONE_INTERESSE for a call for expressions of interest: no requirements, so no percentage (D-39). */
  noticeKind?: 'MANIFESTAZIONE_INTERESSE' | 'GARA' | 'CONCORSO';
  /** Set when somebody at the studio accepted or discarded it. */
  decision?: TenderDecision;
  /** Local date `yyyy-mm-dd` of the publication. */
  publishedOn?: string;
  /** Where the tender documents stand (the files stay on the Edge, D-30). Absent when the Edge sent nothing. */
  documents?: TenderDocuments;
}

/** The disciplinare of a tender: kept on the Edge ("AVAILABLE"), too large to fetch (upload by hand) or not fetched (upload). */
export interface TenderDocuments {
  state: 'AVAILABLE' | 'TOO_LARGE' | 'TO_UPLOAD';
  files: readonly { id: string; name: string; size: number; origin: 'SCARICATO' | 'CARICATO' }[];
  /** Why the search found no document that counts, as the Edge's short code (D-74). */
  missingReason?: string;
  /** Downloaded files the check could not confirm, waiting for a person (D-74). */
  review?: readonly { id: string; name: string; size: number }[];
  /** Outcome of reading the requirements, when they were read. */
  analysis: 'ANALIZZATA' | 'INCOMPLETA' | 'FALLITA' | null;
}

/** A person's judgement on a downloaded file the check could not confirm (D-74). */
export interface TenderDocumentReview extends TenderDocumentRequest {
  accepted: boolean;
}

const MISSING_REASONS: Readonly<Record<string, string>> = {
  NON_CERCATA: 'La ricerca automatica non è ancora passata su questa gara.',
  NO_PORTAL_URL: 'Manca un indirizzo utile della pagina della gara.',
  NO_ORIGIN_LINK: 'La fonte non indica la pagina dell’ente.',
  NO_CANDIDATES: 'Nella pagina trovata non c’è un documento riconoscibile.',
  NO_NEW_DOCUMENT: 'La pagina non offre il documento cercato.',
  SESSION_EXPIRED: 'Il portale chiede una sessione o un accesso.',
  PORTAL_BLOCKS_ROBOTS: 'Il portale non permette la ricerca automatica.',
  CONTENT_MISMATCH: 'I file trovati non risultano il documento di questa gara.',
  NOT_A_PDF: 'Il portale non ha consegnato un PDF.',
  URL_NOT_ALLOWED: 'L’indirizzo non si può consultare in automatico.',
  PAGE_NOT_OPENED: 'La pagina non si è aperta.',
  PAGE_STILL_LOADING: 'La pagina non ha finito di caricarsi.',
  FETCH_FAILED: 'La pagina non si è aperta.',
  TROPPO_GRANDE: 'Il documento trovato supera i 100 MB.',
  RIFIUTATO: 'Il file trovato è stato rifiutato a mano.',
};

/** Why a tender has no document that counts, in words; nothing when it has one or the Edge did not say. */
export function missingReasonLabel(t: Pick<Tender, 'documents'>): string {
  const d = t.documents;
  if (!d || d.state === 'AVAILABLE' || !d.missingReason) return '';
  return MISSING_REASONS[d.missingReason] ?? 'La ricerca automatica non lo ha trovato.';
}

/** Where a person can go to get the document by hand: the best address known, always saying what it is. */
export function documentSource(t: Pick<Tender, 'url' | 'authorityUrl' | 'hintUrl'>): { href: string; label: string } | null {
  const page = authoritySite(t);
  if (page) return { href: page, label: 'Apri il sito dell’ente' };
  const hint = hintSite(t);
  if (hint) return { href: hint, label: 'Sito probabile dell’ente (non verificato)' };
  const institution = institutionalSite(t);
  if (institution) return { href: institution, label: 'Sito istituzionale dell’ente' };
  const source = safeLink(t.url);
  return source ? { href: source, label: 'Apri la scheda della fonte' } : null;
}

/** One requirement of a tender compared with what the studio can prove (`tenders.compare`, answered on request only). */
export interface CompatibilityRow {
  kind: 'SERVIZIO' | 'FATTURATO' | 'PERSONALE' | 'DOCUMENTO';
  label: string;
  outcome: 'SODDISFATTO' | 'MANCANTE' | 'NON_VERIFICABILE';
  required: number | null;
  have: number | null;
  lacking: number | null;
  requiredServices: number | null;
  haveServices: number | null;
  years: number | null;
  provisional: boolean;
  reason: string | null;
  page: number | null;
  quote: string | null;
}

export interface Compatibility {
  notice: string;
  asOf: string;
  percent: number | null;
  rtpRequired: boolean;
  provisional: boolean;
  rtpRequirement: string | null;
  satisfied: number;
  missing: number;
  unverifiable: number;
  rows: CompatibilityRow[];
}

/** Why a requirement could not be checked, in words. */
export function reasonLabel(reason: string | null): string {
  if (!reason) return '';
  if (reason.startsWith('ANNI_MANCANTI:')) return `Fatturato non noto per ${reason.slice('ANNI_MANCANTI:'.length).split(',').join(', ')}`;
  if (reason.startsWith('PERSONA:')) return `In studio: ${reason.slice('PERSONA:'.length)}`;
  const labels: Record<string, string> = {
    PERSONALE_NON_CARICATO: 'Personale dello studio non ancora caricato',
    FIGURA_NON_CHIARA: 'Figura da valutare a mano',
    NESSUNA_PERSONA: 'Nessuna persona in archivio con tutti i requisiti: controlla le qualifiche',
    NON_CITATO: 'Requisito non verificato nel testo del disciplinare',
    NESSUN_ID_OPERA: 'ID opera non indicato',
    NESSUNA_QUANTITA: 'Importo e numero di servizi non indicati',
    ANNI_NON_INDICATI: 'Periodo non indicato',
    ANNI_10: 'Periodo non indicato: considerati gli ultimi 10 anni',
    NON_ANCORA_VERIFICABILE: 'Non ancora verificabile (archivio dei documenti dello studio non ancora presente)',
  };
  return labels[reason] ?? 'Da controllare';
}

/** A click on "Apri" or "Scarica" of one kept document of a tender card. */
export interface TenderDocumentRequest {
  tenderId: string;
  documentId: string;
  name: string;
}

/** Counters of "Stato gare" and the night search box (MENU §5.1). All null/absent until the Hub provides them. */
export interface TenderSummary {
  foundToday: number | null;
  inAnalysis: number | null;
  inPreparation: number | null;
  submitted: number | null;
  clarification: number | null;
  night: { publicationsAnalyzed: number; passedPrefilter: number; compatible: number; manualDocuments: number } | null;
}

/** A call for expressions of interest has nothing to compare with the studio: no feasibility is shown. */
/** The document that holds the rules: for a competition it is the bando di concorso (D-71). */
export const rulesDocumentName = (t: Pick<Tender, 'noticeKind'>): string => (t.noticeKind === 'CONCORSO' ? 'Bando di concorso' : 'Disciplinare');

export const isInterestCall = (t: Pick<Tender, 'noticeKind'>): boolean => t.noticeKind === 'MANIFESTAZIONE_INTERESSE';

/** Links come from outside (publishing portals): only plain https, no credentials in the address. */
export function safeLink(url: string | undefined | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && !u.username && !u.password ? u.href : null;
  } catch {
    return null;
  }
}

/**
 * Where the arrow of a card goes: the site of the contracting authority (or of the portal it publishes on) or the TED notice.
 * The card of Europaconcorsi or Infordat itself is not the authority's site, so a tender known only from there has no link
 * and the arrow opens the sheet inside the app instead (D-40).
 */
export function authoritySite(t: Pick<Tender, 'url'>): string | null {
  const href = safeLink(t.url);
  if (!href) return null;
  const host = new URL(href).hostname.toLowerCase();
  const aggregator = host === 'europaconcorsi.com' || host.endsWith('.europaconcorsi.com') || host.endsWith('infordat.com');
  return aggregator || isThirdPartySite(href) ? null : href;
}

/** Sites that republish notices (professional orders, trade news): never presented as the authority's site (D-68). */
const THIRD_PARTY = /(^|\.)([a-z]+\.)?ordin(g|e|i|a)[a-z]*\.|appaltipertutti\.|infoappalti\.|edilportale\.|professionearchitetto\.|ingenio-web\./;

export function isThirdPartySite(url: string | undefined | null): boolean {
  const href = safeLink(url);
  return href !== null && THIRD_PARTY.test(new URL(href).hostname.toLowerCase());
}

/** The authority's institutional website, shown when there is no page of the tender on its side (D-68). */
export function institutionalSite(t: Pick<Tender, 'url' | 'authorityUrl'>): string | null {
  return authoritySite(t) ? null : authoritySite({ url: t.authorityUrl });
}

/** The likely, not verified page of the authority, when it is a safe link and not a card of Infordat or Europaconcorsi (D-48). */
export function hintSite(t: Pick<Tender, 'hintUrl'>): string | null {
  return authoritySite({ url: t.hintUrl });
}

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

export type CriticalityLevel = 'ALTA' | 'MEDIA' | 'BASSA';

/** A criticality found in the tender documents (Allegato E.2). `source` names document, page and article. */
export interface Criticality {
  id: string;
  level: CriticalityLevel;
  title: string;
  text: string;
  source: string;
  /** Quesito draft for the contracting authority, or a hint for the technical offer. */
  action: 'QUESITO' | 'SPUNTO';
}

/** A document the system could not download (login, closed platform): the user uploads it by hand (Allegato E.2). */
export interface MissingDocument {
  id: string;
  title: string;
  text: string;
}

export type RequirementStatus = 'OK' | 'MISSING' | 'TO_VERIFY';

export interface Requirement {
  id: string;
  status: RequirementStatus;
  title: string;
  /** Euro amounts for service/turnover requirements: the missing part is computed, never typed in. */
  required?: number;
  available?: number;
  /** Free text for requirements without amounts (e.g. a qualification expiring). */
  note?: string;
}

export interface ScoreEstimate {
  total: number;
  technical: { score: number; max: number; hint: string };
  economic: { score: number; max: number; discountPct: number; balancePct: number };
  anomaly: { fromDiscountPct: number; article: string };
}

/** Everything the tender sheet shows (MENU §5.2). */
export interface TenderDetail extends Tender {
  cig: string;
  /** Local time `HH:mm`. */
  deadlineTime: string;
  scoreSplit: { technical: number; economic: number };
  analyzedDocuments: number;
  criticalities: readonly Criticality[];
  missingDocuments: readonly MissingDocument[];
  requirements: readonly Requirement[];
  score: ScoreEstimate | null;
}

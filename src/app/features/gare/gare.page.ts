import { ChangeDetectionStrategy, Component, computed, effect, inject, OnInit, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { SystemService } from '../../core/system/system.service';
import { TenderFiles } from '../../core/tenders/tender-files';
import { TendersService } from '../../core/tenders/tenders.service';
import { TendersStore } from '../../core/tenders/tenders.store';
import { PageHeaderComponent } from '../../core/ui/page-header.component';
import { TenderDocumentReview } from '../../core/ui/tender.models';
import { authoritySite, Compatibility, IconComponent, isInterestCall, Tender, TenderDocumentRequest, reasonLabel, UiButtonComponent, UiCardComponent, UiProgressComponent, UiTabsComponent, UiTenderCardComponent } from '../../core/ui/ui';

const PAGE_SIZE = 24;

const SOURCE_LABELS: Readonly<Record<string, string>> = { TED: 'TED', EUROPACONCORSI: 'Europaconcorsi', INFORDAT: 'Infordat' };

/** Why a source failed, in words (codes come from the Edge and carry no details). */
const SOURCE_ERRORS: Readonly<Record<string, string>> = {
  EC_NO_CREDENTIALS: 'accesso non configurato sul Mac dello studio',
  EC_LOGIN_FAILED: 'accesso rifiutato',
  EC_BLOCKED: 'il sito ha bloccato la richiesta',
  EC_UNAVAILABLE: 'il sito non risponde',
  EC_UNREACHABLE: 'il sito non è raggiungibile',
  EC_TIMEOUT: 'il sito è troppo lento',
  TED_RATE_LIMIT: 'troppe richieste',
  TED_UNAVAILABLE: 'il servizio non risponde',
  TED_UNREACHABLE: 'il servizio non è raggiungibile',
};

/** What went wrong with an accept, discard or recover, in words. */
function decisionFailure(e: unknown): string {
  const status = (e as { status?: number } | null)?.status;
  if (status === 404 || status === 409) return 'La gara non è più disponibile (scaduta o rimossa): aggiorna l’elenco.';
  if (status === 403) return 'Non hai il permesso di decidere sulle gare.';
  return 'Impossibile salvare la decisione: riprova tra poco.';
}

type FilterId = 'all' | 'compatible' | 'accepted' | 'verify' | 'upload' | 'integrated' | 'discarded' | 'excluded' | 'interest';

/** Lower case without accents, so "Ancona" and "ancónà" are the same word. */
const fold = (s: string): string => s.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Every typed word must appear in the title, the entity, the CIG, the CUP, the number or the categories. */
function matchesAll(t: Tender, words: readonly string[]): boolean {
  if (!words.length) return true;
  const text = fold([t.title, t.entity, t.cig, t.cup, t.id, ...t.workIds].filter(Boolean).join(' '));
  return words.every((w) => text.includes(w));
}

const isDiscarded = (t: Tender): boolean => t.category === 'DISCARDED' || t.decision?.value === 'REJECTED';

/** Outside the studio's range of amounts (D-37): hidden from every tab but its own, never searched or read by the Edge. */
const isExcluded = (t: Tender): boolean => t.amountBand === 'ESCLUSA';

/** In range, not discarded, with no document that counts (D-74). A call for expressions of interest has none to look for. */
const needsDocument = (t: Tender): boolean =>
  !isDiscarded(t) && !isExcluded(t) && !isInterestCall(t) && !!t.documents && t.documents.state !== 'AVAILABLE';

const FILTERS: Record<FilterId, { label: string; match: (t: Tender) => boolean }> = {
  all: { label: 'Tutte', match: (t) => !isDiscarded(t) && !isExcluded(t) },
  compatible: { label: 'Compatibili', match: (t) => t.category === 'COMPATIBLE' && !isDiscarded(t) && !isExcluded(t) },
  accepted: { label: 'Accettate', match: (t) => t.decision?.value === 'ACCEPTED' },
  verify: { label: 'Da verificare', match: (t) => t.category === 'TO_VERIFY' && !t.decision && !isExcluded(t) },
  upload: { label: 'Da caricare', match: needsDocument },
  integrated: { label: 'Appalti integrati', match: (t) => t.integrated && !isDiscarded(t) && !isExcluded(t) },
  interest: { label: 'Manifestazioni d’interesse', match: (t) => isInterestCall(t) && !isDiscarded(t) && !isExcluded(t) },
  discarded: { label: 'Scartate', match: isDiscarded },
  excluded: { label: 'Escluse', match: (t) => isExcluded(t) && !isDiscarded(t) },
};

/**
 * Gare, docs/MENU_E_PAGINE.md §5.1 (screen 03). Tender data comes from the Hub through `TendersStore`; the tender
 * module does not exist yet, so the page shows honest empty states and never sample tenders (capitolato sez. 39).
 */
@Component({
  selector: 'app-gare-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [TenderFiles],
  imports: [RouterLink, PageHeaderComponent, IconComponent, UiButtonComponent, UiCardComponent, UiProgressComponent, UiTabsComponent, UiTenderCardComponent],
  template: `
    <app-page-header title="Gare" [subtitle]="subtitle()">
      @if (canReferences()) {
        <a class="btn" routerLink="/gare/referenze">Referenze dello studio</a>
      }
    </app-page-header>

    <div class="layout">
      <div class="main">
        <div class="bar">
          <ui-tabs label="Filtro gare" [tabs]="tabs()" [(selected)]="filter" />
          <span class="bar-actions">
            <label class="sort">
              <span>Ordina per</span>
              <select [value]="sort()" (change)="sort.set($any($event.target).value)" aria-label="Ordinamento delle gare">
                <option value="deadline">Scadenza più vicina</option>
                <option value="recent">Inserite di recente</option>
              </select>
            </label>
            @if (canSync()) {
              <button uiButton variant="secondary" type="button" [disabled]="syncing()" (click)="sync()">{{ syncing() ? 'Aggiornamento…' : 'Aggiorna gare' }}</button>
            }
            <button uiButton variant="secondary" type="button" disabled><app-icon name="filter" />Filtri</button>
            <button uiButton variant="primary" type="button" disabled title="Disponibile con il modulo Gare"><app-icon name="plus" />Inserisci gara</button>
            <button uiButton variant="secondary" type="button" [attr.aria-pressed]="searching()" (click)="toggleSearch()"><app-icon name="search" />Cerca</button>
          </span>
        </div>

        @if (searching()) {
          <form class="search" role="search" (submit)="$event.preventDefault()">
            <input #q type="search" [value]="query()" (input)="query.set(q.value)" placeholder="Cerca per titolo, ente, CIG, CUP o numero" aria-label="Cerca tra le gare" autocomplete="off" />
            @if (query()) {
              <span class="count" role="status">{{ matching().length }} {{ matching().length === 1 ? 'gara' : 'gare' }}</span>
            }
          </form>
        }

        @if (filter() === 'upload') {
          <p class="empty">Gare senza un documento di gara valido: aprite il sito, scaricatelo e caricatelo qui. {{ reviewCount() }} con file già trovati da verificare. Escluse le scartate, quelle fuori fascia e le manifestazioni d’interesse.</p>
        }
        @if (compatBusy()) {
          <p class="empty" role="status">Confronto con i requisiti dello studio in corso…</p>
        }
        @if (compatError()) {
          <p class="empty" role="alert">{{ compatError() }}</p>
        }
        @if (compat(); as c) {
          <ui-card>
            <section class="compat" aria-label="Dettaglio della fattibilità">
              <header>
                <h2>Fattibilità · {{ c.title }}</h2>
                <button type="button" class="mini" (click)="closeCompat()" aria-label="Chiudi il dettaglio">Chiudi</button>
              </header>
              <p class="note">
                @if (c.data.percent === null) { Da valutare: troppi requisiti non verificabili. } @else { {{ c.data.percent }}% dei requisiti verificabili è soddisfatto. }
                {{ c.data.satisfied }} soddisfatti · {{ c.data.missing }} mancanti · {{ c.data.unverifiable }} non verificabili.
                @if (c.data.provisional) { Calcolo provvisorio: dipende dal fatturato non ancora confermato. }
                Calcolato alla data di pubblicazione ({{ c.data.asOf }}), solo con le referenze approvate.
              </p>
              <table>
                <thead><tr><th>Requisito</th><th>Esito</th><th>Richiesto</th><th>Lo studio</th><th>Manca</th><th>Fonte</th></tr></thead>
                <tbody>
                  @for (r of c.data.rows; track $index) {
                    <tr [attr.data-outcome]="r.outcome">
                      <td>{{ kindLabel(r.kind) }} {{ r.label }}</td>
                      <td>{{ outcomeLabel(r.outcome) }}@if (r.provisional) { (provvisorio) }@if (r.reason) { <small>{{ reason(r.reason) }}</small> }</td>
                      <td>{{ requirement(r) }}</td>
                      <td>{{ have(r) }}</td>
                      <td>{{ lacking(r) }}</td>
                      <td>@if (r.page) { pag. {{ r.page }} }</td>
                    </tr>
                  }
                </tbody>
              </table>
            </section>
          </ui-card>
        }
        @if (decisionError()) {
          <p class="empty" role="alert">{{ decisionError() }}</p>
        }
        @if (documentBusy()) {
          <p class="empty" role="status">Apertura del documento in corso…</p>
        }
        @if (upload(); as u) {
          <p class="empty" role="status">Caricamento di {{ u.name }}: {{ u.percent }}%</p>
        }
        @if (uploadDone()) {
          <p class="empty" role="status">{{ uploadDone() }}</p>
        }
        @if (documentError()) {
          <p class="empty" role="alert">{{ documentError() }}</p>
        }
        @if (syncError()) {
          <p class="empty" role="alert">{{ syncError() }}</p>
        }
        @if (shown().length) {
          <div class="grid">
            @for (t of shown(); track t.id) {
              <ui-tender-card [tender]="t" [threshold]="store.threshold()" (open)="openTender($event)" (accept)="decide($event, 'ACCEPTED')" (reject)="decide($event, 'REJECTED')" (restore)="undo($event)" (viewDocument)="viewDocument($event)" (downloadDocument)="downloadDocument($event)" (uploadDocument)="chooseFile($event)" (reviewDocument)="reviewFile($event)" [detailAllowed]="canReferences()" (showCompatibility)="showCompatibility($event)" />
            }
          </div>
          @if (remaining() > 0) {
            <p class="more">
              <button uiButton variant="secondary" type="button" (click)="showMore()">Mostra altre ({{ remaining() }})</button>
            </p>
          }
        } @else {
          <ui-card>
            <p class="empty">
              @if (store.available()) { Nessuna gara in questo elenco. } @else {
                Nessuna gara da mostrare. Lo studio non ha ancora raccolto pubblicazioni (o non è collegato): le gare trovate su TED compariranno qui.
              }
            </p>
          </ui-card>
        }
      </div>

      <div class="side">
        <ui-card title="Stato gare">
          <ul class="status">
            @for (r of rows(); track r.label) {
              <li>
                <span class="ico" [attr.data-tone]="r.tone"><app-icon [name]="r.icon" [size]="20" /></span>
                <span class="txt">
                  <span class="line"><b>{{ r.label }}</b><small>{{ r.count ?? '—' }}</small></span>
                  <ui-progress [value]="r.pct" [label]="r.label" [tone]="r.progress" />
                </span>
              </li>
            }
          </ul>
        </ui-card>

        <ui-card tone="blue" class="night">
          <small class="eyebrow">Alfon<i>z</i>o · ricerca di stanotte</small>
          @if (night(); as n) {
            <p class="big">Analizzate {{ n.publicationsAnalyzed }} pubblicazioni: {{ n.passedPrefilter }} superano il prefiltro, {{ n.compatible }} sono compatibili con i vostri requisiti.</p>
            @if (n.manualDocuments) {
              <p class="small">{{ n.manualDocuments }} {{ n.manualDocuments === 1 ? 'gara richiede' : 'gare richiedono' }} documenti da caricare a mano.</p>
            }
          } @else if (sourceLines().length) {
            <p class="big">{{ totalOpen() }} {{ totalOpen() === 1 ? 'gara aperta' : 'gare aperte' }} trovate.</p>
            @for (l of sourceLines(); track l.name) {
              <p class="small"><b>{{ l.label }}</b>: {{ l.open }} aperte. {{ l.state }}</p>
            }
            <p class="small">Fattibilità e analisi dei documenti non sono ancora attive: le gare restano «da verificare».</p>
          } @else {
            <p class="big">Nessuna ricerca disponibile.</p>
            <p class="small">La ricerca notturna sulle pubblicazioni non è ancora attiva.</p>
          }
          <button uiButton variant="on-blue" type="button" disabled>Apri riepilogo <app-icon name="arrowRight" /></button>
        </ui-card>
      </div>
    </div>
  `,
  styles: `
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: var(--s3); align-items: start; }
    .main, .side { display: flex; flex-direction: column; gap: var(--s2); min-width: 0; }
    .bar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: var(--s2); }
    .bar-actions { display: flex; gap: var(--s1); align-items: center; flex-wrap: wrap; }
    .search { display: flex; align-items: center; gap: var(--s2); }
    .search input { flex: 1; min-width: 0; height: 40px; border-radius: var(--radius-ctl); border: 1px solid var(--line); background: var(--surface, #fff); padding: 0 var(--s2); font-size: 14px; color: var(--text); }
    .search .count { font-size: 13px; color: var(--muted); white-space: nowrap; }
    .sort { display: flex; align-items: center; gap: var(--s1); font-size: 12px; color: var(--muted); }
    .sort select { height: 40px; border-radius: var(--radius-ctl); border: 1px solid var(--line); background: var(--surface, #fff); padding: 0 var(--s1); font-size: 14px; color: var(--text); }
    .compat { padding: var(--s2); overflow-x: auto; }
    .compat header { display: flex; align-items: center; justify-content: space-between; gap: var(--s2); }
    .compat h2 { font-size: 17px; margin: 0; }
    .compat .note { color: var(--muted); font-size: 13px; margin: var(--s1) 0; }
    .compat table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .compat th, .compat td { text-align: left; padding: 6px var(--s1); border-top: 1px solid var(--line); vertical-align: top; }
    .compat small { display: block; color: var(--muted); }
    .compat tr[data-outcome='MANCANTE'] td:nth-child(2) { color: var(--red, #c0392b); font-weight: 600; }
    .compat .mini { height: 28px; padding: 0 var(--s2); border-radius: 14px; border: 1px solid var(--line); background: var(--bg-card); color: var(--blue); font-size: 12px; font-weight: 600; cursor: pointer; }
    .more { display: flex; justify-content: center; margin: var(--s2) 0 0; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: var(--s2); }
    .status { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--s2); }
    .status li { display: flex; align-items: center; gap: var(--s2); }
    .ico { display: grid; place-items: center; flex: none; width: 44px; height: 44px; border-radius: var(--radius-ctl); background: var(--lilac-2); color: var(--text); }
    .ico[data-tone='blue'] { background: var(--blue-soft); color: var(--blue); }
    .ico[data-tone='yellow'] { background: var(--lv-mid-bg); color: var(--lv-mid-fg); }
    .ico[data-tone='green'] { background: var(--lv-low-bg); color: var(--lv-low-fg); }
    .ico[data-tone='pink'] { background: var(--lv-high-bg); color: var(--lv-high-fg); }
    .txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
    .line { display: flex; justify-content: space-between; align-items: baseline; }
    .line b { font-size: 14px; font-weight: 600; }
    .line small { font-size: 12px; color: var(--muted); }
    .night { display: flex; flex-direction: column; gap: var(--s2); }
    .night { --gap: var(--s2); }
    .eyebrow { display: block; font-size: 13px; color: var(--blue-on-2); margin-bottom: var(--s1); }
    .eyebrow i { display: inline-block; transform: scaleX(-1); font-style: normal; }
    .big { margin: 0 0 var(--s1); font-size: 20px; font-weight: 600; line-height: 1.35; }
    .small { margin: 0 0 var(--s2); font-size: 13px; color: var(--blue-on-2); }
    @media (max-width: 1279px) { .layout { grid-template-columns: 1fr; } }
  `,
})
export class GarePage implements OnInit {
  protected readonly store = inject(TendersStore);
  private readonly router = inject(Router);
  private readonly service = inject(TendersService);
  private readonly system = inject(SystemService);
  private readonly auth = inject(AuthService);

  protected readonly syncing = signal(false);
  protected readonly syncError = signal<string | null>(null);
  /** Starting the collection is an administrative action: the Edge applies its own whitelist as well. */
  protected readonly canReferences = computed(() => this.auth.hasPermission('TENDERS_ALL'));
  protected readonly canSync = computed(() => this.auth.hasPermission('SETTINGS_MANAGE'));
  protected readonly totalOpen = computed(() => this.store.sources().reduce((n, x) => n + x.open, 0));
  protected readonly sourceLines = computed(() =>
    this.store.sources().map((s) => ({
      name: s.name,
      label: SOURCE_LABELS[s.name] ?? s.name,
      open: s.open,
      state:
        s.status === 'FAILED'
          ? `L’ultimo aggiornamento non è riuscito${s.errorCode && SOURCE_ERRORS[s.errorCode] ? ` (${SOURCE_ERRORS[s.errorCode]})` : ''}.`
          : !s.syncedAt
            ? 'Non ancora aggiornato.'
            : `Aggiornato: ${new Date(s.syncedAt).toLocaleString('it-IT', { timeZone: 'Europe/Rome', dateStyle: 'short', timeStyle: 'short' })}.`,
    })),
  );

  ngOnInit(): void {
    this.service.load().subscribe();
  }

  protected sync(): void {
    this.syncing.set(true);
    this.syncError.set(null);
    // Two jobs on the Edge, one per source. The second one is slow on purpose (one request every 3 seconds).
    forkJoin([this.system.runJob('TENDERS_SYNC'), this.system.runJob('TENDERS_SYNC_EC')]).subscribe({
      next: () => {
        // The projection arrives when a job ends: reload a little later, then again once the slow one is done.
        setTimeout(() => this.service.load().subscribe(), 8000);
        setTimeout(() => {
          this.service.load().subscribe();
          this.syncing.set(false);
        }, 20000);
        setTimeout(() => this.service.load().subscribe(), 300000);
      },
      error: () => {
        this.syncing.set(false);
        this.syncError.set('Impossibile avviare l’aggiornamento: studio non collegato o permessi insufficienti.');
      },
    });
  }

  protected readonly decisionError = signal<string | null>(null);

  protected decide(id: string, value: 'ACCEPTED' | 'REJECTED'): void {
    this.decisionError.set(null);
    this.service.decide(id, value).subscribe({ error: (e: unknown) => this.decisionError.set(decisionFailure(e)) });
  }

  protected undo(id: string): void {
    this.decisionError.set(null);
    this.service.clear(id).subscribe({ error: (e: unknown) => this.decisionError.set(decisionFailure(e)) });
  }

  protected readonly compat = signal<{ title: string; data: Compatibility } | null>(null);
  protected readonly compatBusy = signal(false);
  protected readonly compatError = signal<string | null>(null);

  /** Asks the studio for the comparison of one tender (the Hub relays the command and erases the answer soon after). */
  protected showCompatibility(tenderId: string): void {
    this.compatError.set(null);
    this.compatBusy.set(true);
    const title = this.store.tenders().find((t) => t.id === tenderId)?.title ?? tenderId;
    this.service.compatibility(tenderId).subscribe({
      next: (data) => {
        this.compatBusy.set(false);
        this.compat.set({ title, data });
      },
      error: (e: unknown) => {
        this.compatBusy.set(false);
        this.compatError.set(e instanceof Error && e.message ? e.message : 'Impossibile leggere il dettaglio della fattibilità.');
      },
    });
  }

  protected closeCompat(): void {
    this.compat.set(null);
  }

  protected kindLabel(kind: string): string {
    return { SERVIZIO: 'Servizi', FATTURATO: 'Fatturato', PERSONALE: 'Personale', DOCUMENTO: 'Documento' }[kind] ?? kind;
  }
  protected outcomeLabel(outcome: string): string {
    return { SODDISFATTO: 'Soddisfatto', MANCANTE: 'Mancante', NON_VERIFICABILE: 'Non verificabile' }[outcome] ?? outcome;
  }
  protected reason(code: string): string {
    return reasonLabel(code);
  }
  private euro(v: number): string {
    return v.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  }
  protected requirement(r: Compatibility['rows'][number]): string {
    const parts: string[] = [];
    if (r.required !== null) parts.push(this.euro(r.required));
    if (r.requiredServices !== null) parts.push(`${r.requiredServices} serv.`);
    if (r.years !== null) parts.push(`${r.years} anni`);
    return parts.join(' · ') || '—';
  }
  protected have(r: Compatibility['rows'][number]): string {
    if (r.have === null) return '—';
    return r.haveServices !== null ? `${this.euro(r.have)} · ${r.haveServices} serv.` : this.euro(r.have);
  }
  protected lacking(r: Compatibility['rows'][number]): string {
    return r.lacking === null || r.lacking === 0 ? '—' : this.euro(r.lacking);
  }

  private readonly files = inject(TenderFiles);
  protected readonly documentError = this.files.error;
  protected readonly documentBusy = this.files.busy;
  protected readonly upload = this.files.upload;
  protected readonly uploadDone = this.files.done;
  protected viewDocument(r: TenderDocumentRequest): void {
    this.files.view(r);
  }
  protected downloadDocument(r: TenderDocumentRequest): void {
    this.files.download(r);
  }
  protected readonly reviewCount = computed(() => this.store.tenders().filter((t) => needsDocument(t) && t.documents?.review?.length).length);
  protected reviewFile(r: TenderDocumentReview): void {
    this.files.review(r);
  }
  protected chooseFile(tenderId: string): void {
    this.files.choose(tenderId);
  }

  /** The arrow goes to the site of the contracting authority; without one, to the sheet inside the app (D-40). */
  protected openTender(id: string): void {
    const tender = this.store.tenders().find((t) => t.id === id);
    const site = tender ? authoritySite(tender) : null;
    if (site) {
      window.open(site, '_blank', 'noopener,noreferrer');
      return;
    }
    void this.router.navigate(['/gare', id]);
  }

  protected readonly filter = signal<string>('all');

  private readonly list = this.store.tenders;
  protected readonly tabs = computed(() =>
    (Object.keys(FILTERS) as FilterId[]).map((id) => ({
      id,
      label: FILTERS[id].label,
      // A count appears only when the Hub provided tenders: no invented "0".
      count: this.store.available() ? this.list().filter(FILTERS[id].match).length : undefined,
    })),
  );
  protected readonly sort = signal<'deadline' | 'recent'>('deadline');
  /** How many cards are drawn: a long list is shown in groups, each card is heavy to draw. */
  private readonly visible = signal(PAGE_SIZE);

  protected readonly searching = signal(false);
  protected readonly query = signal('');

  protected toggleSearch(): void {
    this.searching.update((v) => !v);
    // Closing the search also clears it: an invisible filter would hide tenders with no sign of why.
    if (!this.searching()) this.query.set('');
  }

  protected readonly matching = computed(() => {
    const f = FILTERS[this.filter() as FilterId] ?? FILTERS.all;
    const words = fold(this.query()).split(' ').filter(Boolean);
    const list = this.list().filter(f.match).filter((t) => matchesAll(t, words));
    return this.sort() === 'recent'
      ? [...list].sort((a, b) => (b.publishedOn ?? '').localeCompare(a.publishedOn ?? '') || a.id.localeCompare(b.id))
      : list; // the Hub already sends them by deadline
  });
  protected readonly shown = computed(() => this.matching().slice(0, this.visible()));
  protected readonly remaining = computed(() => Math.max(0, this.matching().length - this.visible()));

  protected showMore(): void {
    this.visible.update((n) => n + PAGE_SIZE);
  }

  private readonly resetPaging = effect(() => {
    this.filter();
    this.sort();
    this.query();
    untracked(() => this.visible.set(PAGE_SIZE));
  });

  protected readonly subtitle = computed(() => {
    const s = this.store.summary();
    if (!this.store.available() || !s) return 'Nessun dato disponibile';
    const compatible = this.list().filter(FILTERS.compatible.match).length;
    return `${compatible} compatibili · ${this.list().filter(FILTERS.all.match).length} gare aperte · ${s.foundToday ?? 0} individuate oggi`;
  });

  protected readonly night = computed(() => this.store.summary()?.night ?? null);
  protected readonly rows = computed(() => {
    const s = this.store.summary();
    const items = [
      { label: 'Individuate oggi', icon: 'search', tone: 'lilac', progress: 'lilac' as const, count: s?.foundToday ?? null },
      { label: 'In analisi', icon: 'file', tone: 'blue', progress: 'blue' as const, count: s?.inAnalysis ?? null },
      { label: 'In preparazione', icon: 'file', tone: 'yellow', progress: 'yellow' as const, count: s?.inPreparation ?? null },
      { label: 'Presentate', icon: 'tick', tone: 'green', progress: 'green' as const, count: s?.submitted ?? null },
      { label: 'Soccorso istruttorio', icon: 'alert', tone: 'pink', progress: 'pink' as const, count: s?.clarification ?? null },
    ];
    const max = Math.max(1, ...items.map((i) => i.count ?? 0));
    return items.map((i) => ({ ...i, pct: i.count === null ? 0 : (i.count / max) * 100 }));
  });
}

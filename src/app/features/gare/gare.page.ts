import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TendersStore } from '../../core/tenders/tenders.store';
import { PageHeaderComponent } from '../../core/ui/page-header.component';
import { IconComponent, Tender, UiButtonComponent, UiCardComponent, UiProgressComponent, UiTabsComponent, UiTenderCardComponent } from '../../core/ui/ui';

type FilterId = 'all' | 'compatible' | 'verify' | 'integrated' | 'discarded';

const FILTERS: Record<FilterId, { label: string; match: (t: Tender) => boolean }> = {
  all: { label: 'Tutte', match: () => true },
  compatible: { label: 'Compatibili', match: (t) => t.category === 'COMPATIBLE' },
  verify: { label: 'Da verificare', match: (t) => t.category === 'TO_VERIFY' },
  integrated: { label: 'Appalti integrati', match: (t) => t.integrated },
  discarded: { label: 'Scartate', match: (t) => t.category === 'DISCARDED' },
};

/**
 * Gare, docs/MENU_E_PAGINE.md §5.1 (screen 03). Tender data comes from the Hub through `TendersStore`; the tender
 * module does not exist yet, so the page shows honest empty states and never sample tenders (capitolato sez. 39).
 */
@Component({
  selector: 'app-gare-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeaderComponent, IconComponent, UiButtonComponent, UiCardComponent, UiProgressComponent, UiTabsComponent, UiTenderCardComponent],
  template: `
    <app-page-header title="Gare" [subtitle]="subtitle()" />

    <div class="layout">
      <div class="main">
        <div class="bar">
          <ui-tabs label="Filtro gare" [tabs]="tabs()" [(selected)]="filter" />
          <span class="bar-actions">
            <button uiButton variant="secondary" type="button" disabled><app-icon name="filter" />Filtri</button>
            <button uiButton variant="primary" type="button" disabled title="Disponibile con il modulo Gare"><app-icon name="plus" />Inserisci gara</button>
          </span>
        </div>

        @if (shown().length) {
          <div class="grid">
            @for (t of shown(); track t.id) {
              <ui-tender-card [tender]="t" [threshold]="store.threshold()" (open)="openTender($event)" />
            }
          </div>
        } @else {
          <ui-card>
            <p class="empty">
              @if (store.available()) { Nessuna gara in questo elenco. } @else {
                Nessuna gara da mostrare. Il monitoraggio delle pubblicazioni (ANAC, TED, piattaforme) non è ancora attivo: le gare compatibili compariranno qui con l’indicatore di fattibilità.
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
    .bar-actions { display: flex; gap: var(--s1); }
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
export class GarePage {
  protected readonly store = inject(TendersStore);
  private readonly router = inject(Router);

  protected openTender(id: string): void {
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
  protected readonly shown = computed(() => {
    const f = FILTERS[this.filter() as FilterId] ?? FILTERS.all;
    return this.list().filter(f.match);
  });

  protected readonly subtitle = computed(() => {
    const s = this.store.summary();
    if (!this.store.available() || !s) return 'Nessun dato disponibile';
    const compatible = this.list().filter(FILTERS.compatible.match).length;
    return `${compatible} compatibili · ${s.foundToday} individuate oggi`;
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

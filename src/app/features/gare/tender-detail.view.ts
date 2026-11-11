import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { formatAmount, formatDayMonth } from '../../core/ui/it-format';
import { IconComponent, TenderDetail, UiButtonComponent, UiCardComponent, UiCriticalityRowComponent, UiHeroComponent, UiNoticeComponent, UiPillComponent, UiRequirementRowComponent, UiScoreRingComponent, UiTabsComponent } from '../../core/ui/ui';

const fmt = (n: number) => n.toLocaleString('it-IT', { maximumFractionDigits: 1 });

/** Tender sheet, docs/MENU_E_PAGINE.md §5.2 (screen 10). Purely presentational: the data comes from the caller. */
@Component({
  selector: 'app-tender-detail-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, UiButtonComponent, UiCardComponent, UiCriticalityRowComponent, UiHeroComponent, UiNoticeComponent, UiPillComponent, UiRequirementRowComponent, UiScoreRingComponent, UiTabsComponent],
  template: `
    <div class="layout">
      <div class="main">
        <ui-hero [title]="d().title">
          <span heroTags class="tags">
            <ui-pill tone="blue">{{ d().typeLabel }}</ui-pill>
            <ui-pill tone="blue">CIG {{ d().cig }}</ui-pill>
            <ui-pill tone="blue">Scade {{ due() }} · ore {{ d().deadlineTime }}</ui-pill>
          </span>
          {{ d().entity }}{{ amountLine() }} · Tecnica {{ d().scoreSplit.technical }} / Economica {{ d().scoreSplit.economic }}
        </ui-hero>

        <ui-tabs label="Sezioni della gara" [tabs]="tabs()" [(selected)]="tab" />

        @if (tab() === 'critical') {
          <ui-card title="Criticità della gara e degli elaborati">
            <span cardAction>Analizzati {{ d().analyzedDocuments }} documenti@if (d().missingDocuments.length) { · {{ d().missingDocuments.length }} non scaricabil{{ d().missingDocuments.length === 1 ? 'e' : 'i' }} }</span>
            @for (c of d().criticalities; track c.id) {
              <ui-criticality-row [level]="c.level" [title]="c.title" [text]="c.text" [source]="c.source">
                <button rowAction uiButton variant="secondary" type="button" disabled title="Disponibile con l'AI delle gare">{{ c.action === 'QUESITO' ? 'Bozza quesito' : 'Spunto offerta' }}</button>
              </ui-criticality-row>
            } @empty {
              <p class="empty">Nessuna criticità individuata nei documenti analizzati.</p>
            }
            @for (m of d().missingDocuments; track m.id) {
              <ui-notice class="doc" [title]="m.title" [text]="m.text">
                <button noticeAction uiButton variant="primary" type="button" disabled title="Disponibile con il modulo Gare"><app-icon name="upload" />Carica</button>
              </ui-notice>
            }
          </ui-card>
        } @else {
          <ui-card [title]="currentLabel()">
            <p class="empty">Questa scheda non è ancora collegata ai dati della gara. Sarà attiva nella Release 5.</p>
          </ui-card>
        }
      </div>

      <div class="side">
        <ui-card title="Punteggio stimato">
          <span cardAction>AI commissario</span>
          @if (d().score; as s) {
            <div class="ring"><ui-score-ring [value]="s.total" /></div>
            <dl>
              <div class="line"><div><dt>Tecnica</dt><dd>{{ s.technical.hint }}</dd></div><b>{{ n(s.technical.score) }} / {{ s.technical.max }}</b></div>
              <div class="line"><div><dt>Economica</dt><dd>Ribasso {{ n(s.economic.discountPct) }}% · equilibrio al {{ n(s.economic.balancePct) }}%</dd></div><b>{{ n(s.economic.score) }} / {{ s.economic.max }}</b></div>
              <div class="line"><div><dt>Zona anomalia</dt><dd>Dal {{ n(s.anomaly.fromDiscountPct) }}% di ribasso ({{ s.anomaly.article }})</dd></div><ui-pill tone="high">evita</ui-pill></div>
            </dl>
          } @else {
            <p class="empty">Nessuna stima disponibile: la simulazione del punteggio parte con l’offerta tecnica.</p>
          }
        </ui-card>

        <ui-card title="Requisiti">
          <ui-pill cardAction [tone]="reqTone()">{{ reqBadge() }}</ui-pill>
          @for (r of d().requirements; track r.id) {
            <ui-requirement-row [status]="r.status" [title]="r.title" [required]="r.required" [available]="r.available" [note]="r.note" />
          } @empty {
            <p class="empty">Verifica dei requisiti non ancora disponibile.</p>
          }
        </ui-card>
      </div>
    </div>
  `,
  styles: `
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: var(--s3); align-items: start; }
    .main, .side { display: flex; flex-direction: column; gap: var(--s2); min-width: 0; }
    .tags { display: flex; flex-wrap: wrap; gap: var(--s1); margin-bottom: var(--s1); }
    .doc { margin-top: var(--s2); }
    .ring { display: grid; place-items: center; margin: var(--s2) 0 var(--s3); }
    dl { margin: 0; }
    .line { display: flex; align-items: center; justify-content: space-between; gap: var(--s2); padding: 12px 0; border-top: 1px solid var(--track); }
    dt { font-size: 14px; font-weight: 600; }
    dd { margin: 2px 0 0; font-size: 12px; color: var(--muted); }
    .line b { font-size: 15px; font-weight: 600; white-space: nowrap; }
    @media (max-width: 1279px) { .layout { grid-template-columns: 1fr; } }
  `,
})
export class TenderDetailViewComponent {
  readonly detail = input.required<TenderDetail>();
  protected readonly d = this.detail;
  protected readonly tab = signal('critical');

  protected readonly tabs = computed(() => [
    { id: 'summary', label: 'Riepilogo' },
    { id: 'critical', label: 'Criticità', count: this.d().criticalities.length },
    { id: 'requirements', label: 'Requisiti' },
    { id: 'score', label: 'Punteggio' },
    { id: 'technical', label: 'Offerta tecnica' },
    { id: 'admin', label: 'Amministrativa' },
    { id: 'send', label: 'Invio' },
  ]);
  protected readonly currentLabel = computed(() => this.tabs().find((t) => t.id === this.tab())?.label ?? '');
  protected readonly due = computed(() => formatDayMonth(this.d().deadline));
  protected readonly amountLine = computed(() => (this.d().amount === null ? '' : ` · Importo servizi ${formatAmount(this.d().amount!)}`));
  protected readonly n = fmt;

  private readonly missing = computed(() => this.d().requirements.filter((r) => r.status === 'MISSING').length);
  private readonly toVerify = computed(() => this.d().requirements.filter((r) => r.status === 'TO_VERIFY').length);
  protected readonly reqBadge = computed(() => {
    if (this.missing()) return `${this.missing()} ${this.missing() === 1 ? 'mancante' : 'mancanti'}`;
    if (this.toVerify()) return `${this.toVerify()} da verificare`;
    return this.d().requirements.length ? 'Soddisfatti' : '—';
  });
  protected readonly reqTone = computed(() => (this.missing() ? ('mid' as const) : this.toVerify() ? ('info' as const) : ('low' as const)));
}

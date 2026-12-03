import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { formatAmount } from '../../core/ui/it-format';
import { authoritySite, hintSite, institutionalSite, isThirdPartySite, isInterestCall, rulesDocumentName, safeLink, Tender, TenderDocumentRequest, missingReasonLabel, TenderDocumentReview } from '../../core/ui/tender.models';
import { UiDocReviewComponent } from '../../core/ui/ui-doc-review.component';
import { UiButtonComponent, UiCardComponent, UiHeroComponent, UiPillComponent } from '../../core/ui/ui';

const SOURCES: Readonly<Record<string, string>> = { TED: 'TED', EUROPACONCORSI: 'Europaconcorsi', INFORDAT: 'Infordat' };
const BANDS: Readonly<Record<string, string>> = {
  IN_FASCIA: 'Nella fascia di importi dello studio',
  ESCLUSA: 'Fuori dalla fascia di importi: non viene cercata né letta',
  DA_VERIFICARE: 'Importo da verificare nei documenti',
};

/**
 * Sheet of a monitored tender, built only from what the Hub projects (the list entry). What the Hub does not send (requirements,
 * criticalities, score) is said to be missing and never filled in (capitolato sez. 39). Presentational: the page owns the actions.
 */
@Component({
  selector: 'app-tender-sheet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButtonComponent, UiCardComponent, UiDocReviewComponent, UiHeroComponent, UiPillComponent],
  template: `
    <ui-hero [title]="tender().title">
      <span heroTags class="tags">
        <ui-pill tone="blue">{{ tender().typeLabel }}</ui-pill>
        <ui-pill tone="blue">Scade {{ deadline() }}</ui-pill>
        @if (source()) { <ui-pill tone="blue">{{ source() }}</ui-pill> }
      </span>
      {{ tender().entity }} · {{ amount() }}
    </ui-hero>

    <div class="grid">
      <ui-card title="Dati della gara">
        <dl>
          <div><dt>Ente</dt><dd>{{ tender().entity }}</dd></div>
          <div><dt>Importo dei servizi</dt><dd>{{ amount() }}@if (band()) { <small>{{ band() }}</small> }</dd></div>
          <div><dt>Scadenza offerte</dt><dd>{{ deadline() }}</dd></div>
          @if (tender().publishedOn) { <div><dt>Pubblicata il</dt><dd>{{ published() }}</dd></div> }
          <div><dt>CIG</dt><dd>{{ tender().cig || 'non ancora letto dai documenti' }}</dd></div>
          <div><dt>CUP</dt><dd>{{ tender().cup || 'non ancora letto dai documenti' }}</dd></div>
          @if (tender().workIds.length) { <div><dt>Categorie</dt><dd>{{ tender().workIds.join(' · ') }}</dd></div> }
          <div><dt>Decisione dello studio</dt><dd>{{ decision() }}</dd></div>
        </dl>
        @if (link(); as href) {
          <a uiButton variant="secondary" [href]="href" target="_blank" rel="noopener noreferrer">{{ linkLabel() }}</a>
        }
        @if (institution(); as site) {
          <p class="note">Sito istituzionale dell’ente, da IndicePA (non è la pagina della gara): <a [href]="site" target="_blank" rel="noopener noreferrer">{{ site }}</a></p>
        }
        @if (hint(); as hintHref) {
          <p class="note">Sito probabile dell’ente (non verificato): <a [href]="hintHref" target="_blank" rel="noopener noreferrer">{{ hintHref }}</a></p>
        }
      </ui-card>

      <ui-card title="Fattibilità">
        @if (interest()) {
          <p class="note">Manifestazione d’interesse: non ha requisiti da confrontare con lo studio, quindi nessuna percentuale. Se il riconoscimento fosse sbagliato, controlla l’avviso originale.</p>
        } @else {
        <dl>
          <div>
            <dt>Compatibilità con lo studio</dt>
            <dd>
              @if (tender().feasibility.percent !== null && tender().feasibilityEstimated) { {{ tender().feasibility.percent }}% <small>stima, senza il disciplinare: fatturato dello studio degli ultimi 3 anni rispetto a 2 volte l'importo a base di gara. Non considera i servizi analoghi (le referenze). Si sostituisce col dato verificato quando i requisiti sono letti.</small> }
              @else if (tender().feasibility.percent !== null) { {{ tender().feasibility.percent }}%@if (tender().feasibilityProvisional) { <small>calcolo provvisorio: dipende dal fatturato non confermato</small> } }
              @else if (tender().feasibility.rtpRequired) { Serve un RTP@if (tender().rtpRequirement) { · requisito {{ tender().rtpRequirement }} } }
              @else { non ancora calcolata <small>servono i requisiti letti dal disciplinare</small> }
            </dd>
          </div>
        </dl>
        <p class="note">Requisiti, criticità e punteggio stimato non sono ancora collegati ai dati di questa gara.</p>
        }
      </ui-card>

      <ui-card [title]="rulesName() + ' e documenti'">
        @if (tender().documents; as d) {
          <p class="line" [attr.data-state]="d.state">{{ docLine() }}</p>
          @if (d.state === 'AVAILABLE' && d.files.length) {
            <ul class="files">
              @for (f of d.files; track f.id) {
                <li>
                  <span class="fname" [title]="f.name">{{ f.name }}</span>
                  <button type="button" uiButton variant="secondary" (click)="view.emit(request(f))">Apri</button>
                  <button type="button" uiButton variant="secondary" (click)="download.emit(request(f))">Scarica</button>
                </li>
              }
            </ul>
          }
        } @else {
          <p class="line">Lo studio non ha ancora inviato informazioni sui documenti di questa gara.</p>
        }
        @if (reason()) { <p class="note">{{ reason() }}</p> }
        @if (tender().documents?.review; as files) {
          <div class="review"><ui-doc-review [tenderId]="tender().id" [files]="files" [documentName]="rulesName()" (view)="view.emit($event)" (review)="review.emit($event)" /></div>
        }
        <button type="button" uiButton variant="primary" (click)="upload.emit(tender().id)">Carica {{ rulesName().toLowerCase() }}</button>
      </ui-card>
    </div>
  `,
  styles: `
    :host { display: grid; gap: var(--s3); min-width: 0; }
    .grid { display: grid; gap: var(--s3); grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); align-items: start; }
    dl { display: grid; gap: var(--s2); margin: 0 0 var(--s2); }
    dl div { display: grid; gap: 2px; }
    dt { font-size: 13px; color: var(--muted); }
    dd { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
    dd small { display: block; font-weight: 400; font-size: 13px; color: var(--muted); }
    .note, .line { margin: 0 0 var(--s2); font-size: 14px; color: var(--muted); }
    .line[data-state='TOO_LARGE'] { color: var(--text); font-weight: 600; }
    .review { margin-bottom: var(--s2); }
    .files { list-style: none; margin: 0 0 var(--s2); padding: 0; display: grid; gap: var(--s1); }
    .files li { display: flex; align-items: center; gap: var(--s1); min-width: 0; }
    .fname { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; }
  `,
})
export class TenderSheetComponent {
  readonly tender = input.required<Tender>();
  readonly view = output<TenderDocumentRequest>();
  readonly download = output<TenderDocumentRequest>();
  readonly upload = output<string>();
  readonly review = output<TenderDocumentReview>();
  protected readonly reason = computed(() => missingReasonLabel(this.tender()));

  protected readonly interest = computed(() => isInterestCall(this.tender()));
  protected readonly rulesName = computed(() => rulesDocumentName(this.tender()));
  protected readonly amount = computed(() => (this.tender().amount === null ? 'non indicato' : formatAmount(this.tender().amount!, false)));
  protected readonly band = computed(() => BANDS[this.tender().amountBand ?? ''] ?? '');
  protected readonly source = computed(() => SOURCES[this.tender().source ?? ''] ?? '');
  protected readonly link = computed(() => safeLink(this.tender().url));
  protected readonly hint = computed(() => (authoritySite(this.tender()) ? null : hintSite(this.tender())));
  protected readonly institution = computed(() => institutionalSite(this.tender()));
  protected readonly linkLabel = computed(() => {
    if (authoritySite(this.tender())) return 'Apri il sito dell’ente';
    return isThirdPartySite(this.tender().url) ? 'Apri la pagina indicata dalla fonte (sito di terzi)' : 'Apri la scheda sul portale di origine';
  });
  protected readonly deadline = computed(() => fullDate(this.tender().deadline));
  protected readonly published = computed(() => fullDate(this.tender().publishedOn));
  protected readonly decision = computed(() => {
    const d = this.tender().decision;
    if (!d) return 'nessuna decisione';
    return `${d.value === 'ACCEPTED' ? 'Accettata' : 'Scartata'} da ${d.by}`;
  });
  protected readonly docLine = computed(() => {
    const d = this.tender().documents;
    if (!d) return '';
    if (d.state === 'AVAILABLE') {
      const read = d.analysis === 'ANALIZZATA' ? 'requisiti letti' : d.analysis === 'INCOMPLETA' ? 'lettura incompleta' : d.analysis === 'FALLITA' ? 'lettura non riuscita' : 'lettura in corso';
      return `${d.files.length === 1 ? '1 documento conservato' : d.files.length + ' documenti conservati'} · ${read}`;
    }
    return d.state === 'TOO_LARGE' ? `${this.rulesName()} oltre 100 MB: va caricato a mano.` : `${this.rulesName()} non scaricato: caricalo qui per far calcolare la fattibilità.`;
  });

  protected request(f: { id: string; name: string }): TenderDocumentRequest {
    return { tenderId: this.tender().id, documentId: f.id, name: f.name };
  }
}

function fullDate(iso: string | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '—';
}

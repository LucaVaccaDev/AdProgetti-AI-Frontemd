import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FEASIBILITY_TINT, feasibilityState } from './feasibility';
import { IconComponent } from './icon.component';
import { formatAmount, formatDayMonth } from './it-format';
import { isInterestCall, rulesDocumentName, Tender, TenderDocumentRequest, statusLabel, documentSource, missingReasonLabel, TenderDocumentReview } from './tender.models';
import { UiDocReviewComponent } from './ui-doc-review.component';
import { UiFeasibilityRingComponent } from './ui-feasibility-ring.component';
import { UiPillComponent } from './ui-pill.component';

const SOURCE_NAMES: Readonly<Record<string, string>> = { TED: 'TED', EUROPACONCORSI: 'Europaconcorsi', INFORDAT: 'Infordat' };

/** Tender card, docs/GRAFICA.md §5.9: tinted top with the feasibility ring, then title, entity, deadline. */
@Component({
  selector: 'ui-tender-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, UiFeasibilityRingComponent, UiPillComponent, UiDocReviewComponent],
  host: { '[attr.data-state]': 'state()' },
  template: `
    <div class="top" [style.background]="tint()">
      <ui-pill class="type" tone="blue">{{ tender().typeLabel }}</ui-pill>
      <div class="status">
        <ui-pill tone="white">{{ label() }}</ui-pill>
        <span class="decide">
          @switch (tender().decision?.value) {
            @case ('ACCEPTED') {
              <button type="button" class="mini" (click)="restore.emit(tender().id)" [attr.aria-label]="'Annulla l’accettazione di ' + tender().title">Annulla</button>
            }
            @case ('REJECTED') {
              <button type="button" class="mini" (click)="restore.emit(tender().id)" [attr.aria-label]="'Recupera la gara ' + tender().title">Recupera</button>
            }
            @default {
              <button type="button" class="mini yes" (click)="accept.emit(tender().id)" [attr.aria-label]="'Accetta la gara ' + tender().title">Accetta</button>
              <button type="button" class="mini no" (click)="reject.emit(tender().id)" [attr.aria-label]="'Scarta la gara ' + tender().title">Scarta</button>
            }
          }
        </span>
      </div>
      @if (interest()) {
        <span class="nocalc">Nessun calcolo</span>
      } @else {
        <ui-feasibility-ring [percent]="f().percent" [reported]="!!f().reported" [rtpRequired]="!!f().rtpRequired" [blocking]="!!f().blocking" [estimated]="!!tender().feasibilityEstimated" />
      }
    </div>
    <div class="body">
      <h3 [attr.title]="tender().title">{{ tender().title }}</h3>
      <div class="row"><span class="entity" [attr.title]="tender().entity">{{ tender().entity }}</span><b class="amount">{{ amount() }}</b></div>
      <div class="row">
        <span class="due"><app-icon name="clock" [size]="14" />Scade {{ due() }}@if (tender().workIds.length) { · {{ tender().workIds.join(' · ') }} }</span>
        <span class="actions">
          <button type="button" class="round" [attr.aria-label]="'Apri la gara ' + tender().title" (click)="open.emit(tender().id)"><app-icon name="arrowUpRight" [size]="16" /></button>
          <button type="button" class="round save" [attr.aria-label]="'Salva la gara ' + tender().title" (click)="save.emit(tender().id)"><app-icon name="bookmark" [size]="16" /></button>
        </span>
      </div>
      <p class="codes">
        <span>CIG @if (tender().cig) { <strong>{{ tender().cig }}</strong> } @else { <em>assente</em> }</span>
        <span>CUP @if (tender().cup) { <strong>{{ tender().cup }}</strong> } @else { <em>assente</em> }</span>
      </p>
      @if (sourceName()) {
        <p class="source">Fonte: <b>{{ sourceName() }}</b></p>
      }
      @if (!interest()) {
      }
      <div class="extra" [class.missing]="missing()">
      @if (!interest() && tender().feasibilityEstimated) {
        <p class="docs">Stima dall'importo, senza il disciplinare.</p>
      } @else if (!interest() && tender().feasibilityProvisional) {
        <p class="docs">Calcolo provvisorio: dipende dal fatturato non ancora confermato.</p>
      }
      @if (!interest() && !tender().feasibilityEstimated && detailAllowed() && (f().percent !== null || f().rtpRequired)) {
        <button type="button" class="mini detail" (click)="showCompatibility.emit(tender().id)" [attr.aria-label]="'Dettaglio della fattibilità della gara ' + tender().title">Dettaglio fattibilità</button>
      }
      @if (docLine(); as line) {
        <p class="docs" [attr.data-state]="tender().documents?.state">{{ line }}</p>
        @if (toReview().length) {
          <ui-doc-review [tenderId]="tender().id" [files]="toReview()" [documentName]="rulesName()" (view)="viewDocument.emit($event)" (review)="reviewDocument.emit($event)" />
        }
        <button type="button" class="mini upload" (click)="uploadDocument.emit(tender().id)" [attr.aria-label]="'Carica un documento per la gara ' + tender().title">Carica {{ rulesName().toLowerCase() }}</button>
        @if (missing() && !interest()) {
          @if (reason()) { <p class="docs why">{{ reason() }}</p> }
          @if (source(); as s) { <p class="docs"><a [href]="s.href" target="_blank" rel="noopener noreferrer">{{ s.label }}</a></p> }
        }
        @if (files().length) {
          <ul class="files">
            @for (file of files(); track file.id) {
              <li>
                <span class="fname" [title]="file.name">{{ file.name }}</span>
                <button type="button" class="mini" (click)="viewDocument.emit(request(file))" [attr.aria-label]="'Apri il documento ' + file.name">Apri</button>
                <button type="button" class="mini" (click)="downloadDocument.emit(request(file))" [attr.aria-label]="'Scarica il documento ' + file.name">Scarica</button>
              </li>
            }
          </ul>
        }
      }
      </div>
    </div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; height: 100%; min-width: 0; overflow: hidden; border-radius: var(--radius-card); background: var(--bg-card); box-shadow: var(--shadow-card); }
    .top { position: relative; display: grid; place-items: end center; flex: none; height: 176px; padding-bottom: var(--s2); box-sizing: border-box; }
    .type { position: absolute; top: var(--s2); left: var(--s2); }
    .status { position: absolute; top: var(--s2); right: var(--s2); display: flex; flex-direction: column; align-items: flex-end; gap: var(--s1); }
    .decide { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }
    .mini { height: 28px; padding: 0 var(--s2); min-width: 84px; border-radius: 14px; border: 1px solid var(--line); background: var(--bg-card); color: var(--blue); font-size: 12px; font-weight: 600; cursor: pointer; }
    .mini.yes, .mini.no { border-color: transparent; }
    /* mid tints with dark text of the same hue: clearly green and red, readable (above 4.5:1), not loud */
    .mini.yes { background: #a8dfb8; color: #0f4a20; }
    .mini.no { background: #f5b5b0; color: #7d1510; }
    .body { flex: 1; display: flex; flex-direction: column; padding: var(--s2) var(--s3) var(--s3); }
    h3 { margin: 0; font-size: 14px; font-weight: 600; line-height: 1.4; height: 2.8em; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: var(--s1); margin-top: var(--s1); }
    .entity, .due { font-size: 13px; color: var(--muted); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .entity { white-space: normal; line-height: 1.3; height: 2.6em; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
    .extra { height: 128px; margin-top: 6px; overflow-y: auto; }
    .extra.missing { height: 168px; }
    .due { display: inline-flex; align-items: center; gap: 6px; }
    .amount { font-size: 13px; font-weight: 600; white-space: nowrap; }
    .actions { display: flex; gap: var(--s1); flex: none; }
    .round { display: grid; place-items: center; width: 30px; height: 30px; padding: 0; border-radius: 50%; border: 1px solid var(--line); background: var(--bg-card); color: var(--blue); cursor: pointer; }
    .round.save { border-color: transparent; background: var(--lilac-soft); }
    .nocalc { font-size: 13px; font-weight: 600; color: var(--blue); }
    .source { margin: 6px 0 0; font-size: 12px; color: var(--muted); }
    .source b { color: var(--text); font-weight: 600; }
    .docs { margin: 6px 0 0; font-size: 13px; color: var(--muted); }
    .upload { display: block; margin: 8px auto 0; background: var(--blue); border-color: var(--blue); color: var(--blue-on); }
    .detail { margin-top: 6px; }
    .codes { display: flex; gap: var(--s2); margin: 6px 0 0; height: 18px; overflow: hidden; white-space: nowrap; font-size: 12px; color: var(--muted); }
    .codes em { font-style: normal; }
    .codes strong { color: var(--text); font-weight: 600; user-select: all; }
    .files { list-style: none; margin: var(--s1) 0 0; padding: 0; display: grid; gap: 6px; }
    .files li { display: flex; align-items: center; gap: var(--s1); min-width: 0; }
    .fname { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; }
    .docs[data-state='TOO_LARGE'] { color: var(--text); font-weight: 600; }
  `,
})
export class UiTenderCardComponent {
  readonly tender = input.required<Tender>();
  readonly threshold = input(75);
  readonly open = output<string>();
  readonly save = output<string>();
  readonly accept = output<string>();
  readonly reject = output<string>();
  /** Takes a decision back: cancels an acceptance or recovers a discarded tender. */
  readonly restore = output<string>();
  /** Opens a kept document of the tender (the page shows it in a window). */
  readonly viewDocument = output<TenderDocumentRequest>();
  /** Who may see the studio's figures (tender manager) gets the button for the requirement-by-requirement detail. */
  readonly detailAllowed = input(false);
  readonly showCompatibility = output<string>();
  /** The user wants to add a document by hand (the page asks for the file and sends it). */
  readonly uploadDocument = output<string>();
  /** A person's judgement on a downloaded file the check could not confirm (D-74). */
  readonly reviewDocument = output<TenderDocumentReview>();
  /** Saves a kept document of the tender. */
  readonly downloadDocument = output<TenderDocumentRequest>();

  protected readonly f = computed(() => this.tender().feasibility);
  protected readonly sourceName = computed(() => SOURCE_NAMES[this.tender().source ?? ''] ?? '');
  protected readonly interest = computed(() => isInterestCall(this.tender()));
  readonly state = computed(() =>
    feasibilityState({ ...this.f(), threshold: this.threshold() }),
  );
  protected readonly tint = computed(() => FEASIBILITY_TINT[this.state()]);
  protected readonly label = computed(() => {
    const decision = this.tender().decision?.value;
    return decision === 'ACCEPTED' ? 'Accettata' : decision === 'REJECTED' ? 'Scartata' : this.interest() ? 'Manifestazione d’interesse' : statusLabel(this.state(), this.tender().rtpRequirement);
  });
  protected readonly amount = computed(() => (this.tender().amount === null ? 'Importo non indicato' : formatAmount(this.tender().amount!)));
  protected readonly due = computed(() => formatDayMonth(this.tender().deadline));
  /** One honest line about the disciplinare; nothing when the Edge sent no information about documents. */
  protected readonly docLine = computed(() => {
    const d = this.tender().documents;
    if (!d) return null;
    if (d.state === 'AVAILABLE') {
      const n = d.files.length;
      const read = d.analysis === 'ANALIZZATA' ? 'analizzato' : d.analysis === 'INCOMPLETA' ? 'analisi incompleta' : d.analysis === 'FALLITA' ? 'analisi non riuscita' : 'analisi in corso';
      return `${rulesDocumentName(this.tender())}: ${n === 1 ? '1 documento' : n + ' documenti'} · ${read}`;
    }
    const name = rulesDocumentName(this.tender());
    if (d.review?.length) return `${name}: ${d.review.length === 1 ? '1 file' : d.review.length + ' file'} da verificare`;
    return d.state === 'TOO_LARGE' ? `${name} oltre 100 MB: da caricare a mano` : `${name} non scaricato: da caricare`;
  });
  protected readonly rulesName = computed(() => rulesDocumentName(this.tender()));
  protected readonly missing = computed(() => !!this.tender().documents && this.tender().documents!.state !== 'AVAILABLE');
  protected readonly toReview = computed(() => this.tender().documents?.review ?? []);
  protected readonly reason = computed(() => missingReasonLabel(this.tender()));
  protected readonly source = computed(() => documentSource(this.tender()));
  /** Only documents the studio really keeps can be opened. */
  protected readonly files = computed(() => {
    const d = this.tender().documents;
    return d?.state === 'AVAILABLE' ? d.files : [];
  });
  protected request(file: { id: string; name: string }): TenderDocumentRequest {
    return { tenderId: this.tender().id, documentId: file.id, name: file.name };
  }
}

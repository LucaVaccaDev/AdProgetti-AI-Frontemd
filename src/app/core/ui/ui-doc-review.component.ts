import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TenderDocumentRequest, TenderDocumentReview } from './tender.models';

/** Downloaded files the check could not confirm (D-74): a person opens them and says whether they are the right document. */
@Component({
  selector: 'ui-doc-review',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul>
      @for (f of files(); track f.id) {
        <li>
          <span class="fname" [title]="f.name"><b>Da verificare:</b> {{ f.name }}</span>
          <span class="actions">
            <button type="button" class="open" (click)="view.emit({ tenderId: tenderId(), documentId: f.id, name: f.name })" [attr.aria-label]="'Apri il file da verificare ' + f.name">Apri</button>
            <button type="button" class="yes" (click)="judge(f, true)" [attr.aria-label]="'Conferma: ' + f.name + ' è il ' + documentName().toLowerCase()">È il {{ documentName().toLowerCase() }}</button>
            <button type="button" class="no" (click)="judge(f, false)" [attr.aria-label]="'Rifiuta: ' + f.name + ' non è il ' + documentName().toLowerCase()">Non è</button>
          </span>
        </li>
      }
    </ul>
  `,
  styles: `
    ul { list-style: none; margin: var(--s1) 0 0; padding: 0; display: grid; gap: var(--s1); }
    li { display: grid; gap: 4px; min-width: 0; }
    .fname { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; }
    .actions { display: flex; flex-wrap: wrap; gap: 6px; }
    button { height: 28px; padding: 0 var(--s2); border-radius: 14px; border: 1px solid var(--line); background: var(--bg-card); color: var(--blue); font-size: 12px; font-weight: 600; cursor: pointer; }
    .yes { background: #a8dfb8; border-color: transparent; color: #0f4a20; }
    .no { background: #f5b5b0; border-color: transparent; color: #7d1510; }
  `,
})
export class UiDocReviewComponent {
  readonly tenderId = input.required<string>();
  readonly files = input.required<readonly { id: string; name: string }[]>();
  /** "Disciplinare", or "Bando di concorso" for a competition. */
  readonly documentName = input.required<string>();
  readonly view = output<TenderDocumentRequest>();
  readonly review = output<TenderDocumentReview>();

  protected judge(f: { id: string; name: string }, accepted: boolean): void {
    this.review.emit({ tenderId: this.tenderId(), documentId: f.id, name: f.name, accepted });
  }
}

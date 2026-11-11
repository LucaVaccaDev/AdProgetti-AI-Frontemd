import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FEASIBILITY_TINT, feasibilityState } from './feasibility';
import { IconComponent } from './icon.component';
import { formatAmount, formatDayMonth } from './it-format';
import { PROBABILITY_LABELS, Tender, statusLabel } from './tender.models';
import { UiFeasibilityRingComponent } from './ui-feasibility-ring.component';
import { UiPillComponent } from './ui-pill.component';

/** Tender card, docs/GRAFICA.md §5.9: tinted top with the feasibility ring, then title, entity, deadline and historical probability. */
@Component({
  selector: 'ui-tender-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, UiFeasibilityRingComponent, UiPillComponent],
  host: { '[attr.data-state]': 'state()' },
  template: `
    <div class="top" [style.background]="tint()">
      <ui-pill class="type" tone="blue">{{ tender().typeLabel }}</ui-pill>
      <ui-pill class="status" tone="white">{{ label() }}</ui-pill>
      <ui-feasibility-ring [percent]="f().percent" [reported]="!!f().reported" [rtpRequired]="!!f().rtpRequired" [blocking]="!!f().blocking" />
    </div>
    <div class="body">
      <h3>{{ tender().title }}</h3>
      <div class="row"><span class="entity">{{ tender().entity }}</span><b class="amount">{{ amount() }}</b></div>
      <div class="row">
        <span class="due"><app-icon name="clock" [size]="14" />Scade {{ due() }}@if (tender().workIds.length) { · {{ tender().workIds.join(' · ') }} }</span>
        <span class="actions">
          <button type="button" class="round" [attr.aria-label]="'Apri la gara ' + tender().title" (click)="open.emit(tender().id)"><app-icon name="arrowUpRight" [size]="16" /></button>
          <button type="button" class="round save" [attr.aria-label]="'Salva la gara ' + tender().title" (click)="save.emit(tender().id)"><app-icon name="bookmark" [size]="16" /></button>
        </span>
      </div>
      <p class="prob">Probabilità storica: <b>{{ probability() }}</b></p>
    </div>
  `,
  styles: `
    :host { display: block; min-width: 0; overflow: hidden; border-radius: var(--radius-card); background: var(--bg-card); box-shadow: var(--shadow-card); }
    .top { position: relative; display: grid; place-items: center; height: 176px; }
    .type { position: absolute; top: var(--s2); left: var(--s2); }
    .status { position: absolute; top: var(--s2); right: var(--s2); }
    .body { padding: var(--s2) var(--s3) var(--s3); }
    h3 { font-size: 14px; font-weight: 600; line-height: 1.4; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: var(--s1); margin-top: var(--s1); }
    .entity, .due { font-size: 13px; color: var(--muted); min-width: 0; }
    .due { display: inline-flex; align-items: center; gap: 6px; }
    .amount { font-size: 13px; font-weight: 600; white-space: nowrap; }
    .actions { display: flex; gap: var(--s1); flex: none; }
    .round { display: grid; place-items: center; width: 30px; height: 30px; padding: 0; border-radius: 50%; border: 1px solid var(--line); background: var(--bg-card); color: var(--blue); cursor: pointer; }
    .round.save { border-color: transparent; background: var(--lilac-soft); }
    .prob { margin: var(--s1) 0 0; font-size: 13px; color: var(--muted); }
    .prob b { color: var(--text); font-weight: 600; }
  `,
})
export class UiTenderCardComponent {
  readonly tender = input.required<Tender>();
  readonly threshold = input(75);
  readonly open = output<string>();
  readonly save = output<string>();

  protected readonly f = computed(() => this.tender().feasibility);
  readonly state = computed(() =>
    feasibilityState({ ...this.f(), threshold: this.threshold() }),
  );
  protected readonly tint = computed(() => FEASIBILITY_TINT[this.state()]);
  protected readonly label = computed(() => statusLabel(this.state(), this.tender().rtpRequirement));
  protected readonly amount = computed(() => (this.tender().amount === null ? 'Importo non indicato' : formatAmount(this.tender().amount!)));
  protected readonly due = computed(() => formatDayMonth(this.tender().deadline));
  protected readonly probability = computed(() => {
    const p = this.tender().historicalProbability;
    return p ? PROBABILITY_LABELS[p] : '—';
  });
}

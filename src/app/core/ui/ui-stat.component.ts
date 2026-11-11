import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { compare } from './compare';

/** Label, big number and comparison line (GRAFICA §5.6). Without a previous value it says so instead of inventing one. */
@Component({
  selector: 'ui-stat',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="label">{{ label() }}</span>
    <span class="value">{{ display() }}</span>
    <span class="cmp" [attr.data-tone]="cmp().tone">
      @if (cmp().value) {
        <b>{{ cmp().value }}</b>
      }
      {{ cmp().text }}
    </span>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 4px; }
    .label { font-size: 12px; color: var(--muted); }
    .value { font-size: 44px; font-weight: 600; letter-spacing: -0.03em; line-height: 1.1; }
    .cmp { font-size: 12px; color: var(--text-2); }
    .cmp b { font-weight: 600; }
    .cmp[data-tone='better'] b { color: var(--lv-low-fg); }
    .cmp[data-tone='worse'] b { color: var(--lv-high-fg); }
    .cmp[data-tone='none'] { color: var(--muted); }
  `,
})
export class UiStatComponent {
  readonly label = input.required<string>();
  readonly value = input.required<number | null>();
  readonly previous = input<number | null>(null);
  readonly compareLabel = input('rispetto alla settimana scorsa');
  readonly higherIsBetter = input(true);
  protected readonly display = computed(() => (this.value() === null ? '—' : this.value()!.toLocaleString('it-IT')));
  protected readonly cmp = computed(() =>
    this.value() === null ? { value: '', text: 'Nessun dato disponibile', tone: 'none' as const } : compare(this.value()!, this.previous(), this.compareLabel(), this.higherIsBetter()),
  );
}

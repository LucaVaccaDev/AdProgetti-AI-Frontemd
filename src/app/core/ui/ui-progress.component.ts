import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Progress bar (GRAFICA §5.11). */
@Component({
  selector: 'ui-progress',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', '[attr.aria-valuenow]': 'pct()', '[attr.aria-label]': 'label()', '[attr.data-tone]': 'tone()' },
  template: '<span [style.width.%]="pct()"></span>',
  styles: `
    :host { display: block; height: 5px; border-radius: 5px; background: var(--track); overflow: hidden; }
    span { display: block; height: 100%; border-radius: 5px; background: var(--blue); }
    :host([data-tone='green']) span { background: var(--ok); }
    :host([data-tone='pink']) span { background: var(--lv-high-fg); }
    :host([data-tone='lilac']) span { background: var(--lilac-mid); }
    :host([data-tone='yellow']) span { background: var(--warn); }
  `,
})
export class UiProgressComponent {
  readonly value = input.required<number>();
  readonly label = input.required<string>();
  readonly tone = input<'blue' | 'green' | 'pink' | 'lilac' | 'yellow'>('blue');
  protected readonly pct = computed(() => Math.max(0, Math.min(100, Math.round(this.value()))));
}

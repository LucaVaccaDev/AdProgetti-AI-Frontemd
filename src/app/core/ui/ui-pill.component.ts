import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** blue = type/category, white = descriptive status, high/mid/low/info = levels and states (GRAFICA §5.5). */
export type UiPillTone = 'blue' | 'white' | 'high' | 'mid' | 'low' | 'info' | 'lilac';

@Component({
  selector: 'ui-pill',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-tone]': 'tone()' },
  template: '<ng-content />',
  styles: `
    :host { display: inline-flex; align-items: center; padding: 4px 12px; border-radius: var(--radius-pill); font-size: 11px; white-space: nowrap; }
    :host([data-tone='blue']) { background: var(--blue); color: var(--blue-on); }
    :host([data-tone='white']) { background: var(--bg-card); color: var(--text); }
    :host([data-tone='high']) { background: var(--lv-high-bg); color: var(--lv-high-fg); font-weight: 600; }
    :host([data-tone='mid']) { background: var(--lv-mid-bg); color: var(--lv-mid-fg); font-weight: 600; }
    :host([data-tone='low']) { background: var(--lv-low-bg); color: var(--lv-low-fg); font-weight: 600; }
    :host([data-tone='info']) { background: var(--lv-info-bg); color: var(--lv-info-fg); font-weight: 600; }
    :host([data-tone='lilac']) { background: var(--lilac-soft); color: var(--text-2); }
  `,
})
export class UiPillComponent {
  readonly tone = input<UiPillTone>('blue');
}

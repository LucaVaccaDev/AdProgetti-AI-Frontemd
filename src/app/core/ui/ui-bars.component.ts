import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Weekly bar chart (GRAFICA §5.7): `today` solid blue, the day before mid lilac, the rest soft lilac. */
@Component({
  selector: 'ui-bars',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bars" role="img" [attr.aria-label]="summary()">
      @for (b of bars(); track $index) {
        <div class="col">
          <span class="bar" [class.today]="$index === todayIndex()" [class.prev]="$index === todayIndex() - 1" [style.height.%]="b.height"></span>
          <small>{{ b.label }}</small>
        </div>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .bars { display: flex; align-items: flex-end; gap: var(--s1); height: 96px; }
    .col { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; gap: 4px; }
    .bar { width: 100%; min-height: 8px; border-radius: 10px; background: var(--lilac-soft); }
    .bar.prev { background: var(--lilac-mid); }
    .bar.today { background: var(--blue); }
    small { font-size: 11px; color: var(--muted); }
  `,
})
export class UiBarsComponent {
  readonly values = input.required<readonly number[]>();
  readonly labels = input.required<readonly string[]>();
  /** Index of today's bar, or -1. */
  readonly todayIndex = input(-1);
  protected readonly bars = computed(() => {
    const max = Math.max(1, ...this.values());
    return this.values().map((v, i) => ({ label: this.labels()[i] ?? '', height: Math.max(8, Math.round((v / max) * 70)) }));
  });
  protected readonly summary = computed(() => this.values().map((v, i) => `${this.labels()[i] ?? ''}: ${v}`).join(', '));
}

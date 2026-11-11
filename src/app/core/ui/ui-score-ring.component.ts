import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const R = 90;
const C = 2 * Math.PI * R;

/** Score ring (screen 10): blue arc on a soft lilac track, never black (GRAFICA §1.2). */
@Component({
  selector: 'ui-score-ring',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'img', '[attr.aria-label]': 'aria()' },
  template: `
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <circle class="track" cx="100" cy="100" [attr.r]="r" />
      <circle class="arc" cx="100" cy="100" [attr.r]="r" [attr.stroke-dasharray]="c" [style.--from]="c" [style.--to]="offset()" />
    </svg>
    <span class="center"><b>{{ text() }}</b><small>su {{ max() }}</small></span>
  `,
  styles: `
    :host { position: relative; display: inline-grid; place-items: center; width: 200px; height: 200px; }
    svg { position: absolute; inset: 0; transform: rotate(-90deg); }
    circle { fill: none; stroke-width: 20; }
    .track { stroke: var(--lilac-soft); }
    .arc { stroke: var(--blue); stroke-linecap: round; stroke-dashoffset: var(--to); animation: fill 600ms ease-out; }
    @keyframes fill { from { stroke-dashoffset: var(--from); } }
    .center { display: flex; flex-direction: column; align-items: center; line-height: 1.1; }
    b { font-size: 40px; font-weight: 600; letter-spacing: -0.03em; }
    small { font-size: 12px; color: var(--muted); }
  `,
})
export class UiScoreRingComponent {
  readonly value = input.required<number>();
  readonly max = input(100);
  protected readonly r = R;
  protected readonly c = C;
  private readonly share = computed(() => Math.max(0, Math.min(1, this.value() / this.max())));
  protected readonly offset = computed(() => C * (1 - this.share()));
  protected readonly text = computed(() => this.value().toLocaleString('it-IT', { maximumFractionDigits: 1 }));
  protected readonly aria = computed(() => `Punteggio stimato ${this.text()} su ${this.max()}`);
}

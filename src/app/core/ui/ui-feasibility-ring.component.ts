import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IconComponent } from './icon.component';
import { FeasibilityState, feasibilityState } from './feasibility';

const RADIUS = 40;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Feasibility indicator in iOS 26 style, docs/GRAFICA.md §5.8 and Allegato F.2: glass disc, ring from 12 o'clock clockwise.
 * The colour follows `feasibilityState`; with no value the ring is empty and says so instead of showing a made-up number.
 */
@Component({
  selector: 'ui-feasibility-ring',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  host: { role: 'img', '[attr.aria-label]': 'aria()', '[attr.data-state]': 'state()' },
  template: `
    <span class="disc">
      <svg viewBox="0 0 90 90" width="90" height="90" aria-hidden="true">
        <circle class="track" [class.estimated]="estimated()" cx="45" cy="45" [attr.r]="r" />
        <circle class="arc" [class.estimated]="estimated()" cx="45" cy="45" [attr.r]="r" [attr.stroke-dasharray]="c" [style.--from]="c" [style.--to]="offset()" />
      </svg>
      <span class="center">
        @if (state() === 'reported') {
          <app-icon name="tick" [size]="20" />
          <small>segnalata</small>
        } @else {
          <b>{{ percentText() }}</b>
          <small>{{ state() === 'unknown' ? 'non calcolata' : estimated() ? 'stima' : 'fattibilità' }}</small>
        }
      </span>
    </span>
  `,
  styles: `
    :host { display: inline-block; --ring: var(--muted); }
    :host([data-state='ok']), :host([data-state='reported']) { --ring: var(--ok); }
    :host([data-state='warn']) { --ring: var(--warn); }
    :host([data-state='ko']) { --ring: var(--ko); }
    .disc { position: relative; display: grid; place-items: center; width: 104px; height: 104px; border-radius: 50%;
      background: rgba(255, 255, 255, 0.42); border: 1px solid rgba(255, 255, 255, 0.85); backdrop-filter: blur(14px);
      box-shadow: 0 10px 24px rgba(40, 40, 80, 0.12), inset 0 8px 12px rgba(255, 255, 255, 0.7); }
    svg { transform: rotate(-90deg); }
    circle { fill: none; stroke-width: 10; }
    .track { stroke: rgba(255, 255, 255, 0.65); }
    .arc { stroke: var(--ring); stroke-linecap: round; stroke-dashoffset: var(--to); filter: drop-shadow(0 0 4px color-mix(in srgb, var(--ring) 40%, transparent)); animation: fill 600ms ease-out; }
    .track.estimated { stroke: rgba(120, 120, 150, 0.45); stroke-dasharray: 4 5; }
    .arc.estimated { opacity: 0.7; }
    @keyframes fill { from { stroke-dashoffset: var(--from); } }
    .center { position: absolute; display: flex; flex-direction: column; align-items: center; line-height: 1.1; color: var(--text); }
    :host([data-state='reported']) .center { color: var(--ring); }
    b { font-size: 20px; font-weight: 600; }
    small { font-size: 9px; color: var(--text-2); }
  `,
})
export class UiFeasibilityRingComponent {
  readonly percent = input<number | null>(null);
  readonly reported = input(false);
  readonly rtpRequired = input(false);
  readonly blocking = input(false);
  readonly threshold = input(75);
  /** An estimate from the base amount, drawn with a dashed track and a softer arc so it never looks like a verified value (D-57). */
  readonly estimated = input(false);

  protected readonly r = RADIUS;
  protected readonly c = CIRCUMFERENCE;
  readonly state = computed<FeasibilityState>(() =>
    feasibilityState({ percent: this.percent(), reported: this.reported(), rtpRequired: this.rtpRequired(), blocking: this.blocking(), threshold: this.threshold() }),
  );
  private readonly shown = computed(() => (this.state() === 'reported' ? 100 : this.percent() === null ? 0 : Math.max(0, Math.min(100, this.percent()!))));
  protected readonly offset = computed(() => CIRCUMFERENCE * (1 - this.shown() / 100));
  protected readonly percentText = computed(() => (this.percent() === null ? '—' : `${Math.round(this.shown())}%`));
  protected readonly aria = computed(() => {
    const s = this.state();
    if (s === 'reported') return 'Gara segnalata';
    if (s === 'unknown') return 'Fattibilità non calcolata';
    if (this.estimated()) return `Fattibilità stimata ${this.percentText()}, senza il disciplinare`;
    return `Fattibilità ${this.percentText()}${s === 'ko' ? ', criticità bloccante o RTP necessario' : ''}`;
  });
}

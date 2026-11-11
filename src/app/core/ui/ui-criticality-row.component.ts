import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CriticalityLevel } from './tender.models';
import { UiPillComponent, UiPillTone } from './ui-pill.component';

const TONES: Record<CriticalityLevel, UiPillTone> = { ALTA: 'high', MEDIA: 'mid', BASSA: 'low' };

/** Criticality row (Allegato E.2): level, title, explanation, source; the action goes in the `[rowAction]` slot. */
@Component({
  selector: 'ui-criticality-row',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiPillComponent],
  template: `
    <ui-pill class="level" [tone]="tone()">{{ level() }}</ui-pill>
    <div class="txt">
      <b>{{ title() }}</b>
      <p>{{ text() }}</p>
      <small>{{ source() }}</small>
    </div>
    <div class="act"><ng-content select="[rowAction]" /></div>
  `,
  styles: `
    :host { display: flex; align-items: flex-start; gap: var(--s2); padding: var(--s2) 0; border-top: 1px solid var(--track); }
    .level { flex: none; margin-top: 2px; min-width: 64px; justify-content: center; }
    .txt { flex: 1; min-width: 0; }
    b { font-size: 15px; font-weight: 600; }
    p { margin: 4px 0; font-size: 14px; color: var(--text-2); }
    small { font-size: 12px; color: var(--muted); }
    .act { flex: none; }
    @media (max-width: 767px) { :host { flex-wrap: wrap; } .act { width: 100%; } }
  `,
})
export class UiCriticalityRowComponent {
  readonly level = input.required<CriticalityLevel>();
  readonly title = input.required<string>();
  readonly text = input.required<string>();
  readonly source = input.required<string>();
  protected readonly tone = computed(() => TONES[this.level()]);
}

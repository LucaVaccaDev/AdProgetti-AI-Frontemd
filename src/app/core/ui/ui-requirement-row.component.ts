import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IconComponent } from './icon.component';
import { formatAmount } from './it-format';
import { RequirementStatus } from './tender.models';

/** Requirement row (Allegato E.3): status icon, title and the figures; the missing amount is computed here. */
@Component({
  selector: 'ui-requirement-row',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  host: { '[attr.data-status]': 'status()' },
  template: `
    <span class="ico" role="img" [attr.aria-label]="statusLabel()"><app-icon [name]="icon()" [size]="16" /></span>
    <span class="txt">
      <b>{{ title() }}</b>
      <small>{{ detail() }}</small>
    </span>
  `,
  styles: `
    :host { display: flex; align-items: flex-start; gap: var(--s2); padding: var(--s2) 0; border-top: 1px solid var(--track); }
    .ico { display: grid; place-items: center; flex: none; width: 32px; height: 32px; border-radius: 50%; background: var(--lv-low-bg); color: var(--lv-low-fg); }
    :host([data-status='MISSING']) .ico { background: var(--lv-high-bg); color: var(--lv-high-fg); }
    :host([data-status='TO_VERIFY']) .ico { background: var(--lv-mid-bg); color: var(--lv-mid-fg); }
    .txt { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    b { font-size: 14px; font-weight: 600; }
    small { font-size: 12px; color: var(--muted); }
  `,
})
export class UiRequirementRowComponent {
  readonly status = input.required<RequirementStatus>();
  readonly title = input.required<string>();
  readonly required = input<number | undefined>(undefined);
  readonly available = input<number | undefined>(undefined);
  readonly note = input<string | undefined>(undefined);

  protected readonly icon = computed(() => (this.status() === 'OK' ? 'tick' : this.status() === 'MISSING' ? 'alert' : 'clock'));
  protected readonly statusLabel = computed(() => (this.status() === 'OK' ? 'Soddisfatto' : this.status() === 'MISSING' ? 'Mancante' : 'Da verificare'));
  protected readonly detail = computed(() => {
    const req = this.required();
    const avail = this.available();
    if (req !== undefined && avail !== undefined) {
      const base = `Richiesti ${formatAmount(req, false)} · disponibili ${formatAmount(avail, false)}`;
      return avail < req ? `${base} · mancano ${formatAmount(req - avail, false)}` : base;
    }
    return this.note() ?? '';
  });
}

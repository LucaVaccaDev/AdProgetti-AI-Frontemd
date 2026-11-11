import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from './icon.component';

/** List row with icon square on a soft tint (GRAFICA §5.10). */
@Component({
  selector: 'ui-list-item',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  host: { '[attr.data-tone]': 'tone()' },
  template: `
    <span class="ico"><app-icon [name]="icon()" [size]="20" /></span>
    <span class="txt"><b>{{ title() }}</b><small>{{ detail() }}</small></span>
  `,
  styles: `
    :host { display: flex; align-items: center; gap: var(--s2); padding: var(--s2) 0; border-bottom: 1px solid var(--line); }
    :host(:last-child) { border-bottom: 0; }
    .ico { display: grid; place-items: center; flex: none; width: 44px; height: 44px; border-radius: var(--radius-ctl); background: var(--lilac-2); color: var(--text); }
    :host([data-tone='green']) .ico { background: var(--lv-low-bg); color: var(--lv-low-fg); }
    :host([data-tone='yellow']) .ico { background: var(--lv-mid-bg); color: var(--lv-mid-fg); }
    :host([data-tone='pink']) .ico { background: var(--lv-high-bg); color: var(--lv-high-fg); }
    :host([data-tone='blue']) .ico { background: var(--blue-soft); color: var(--blue); }
    .txt { display: flex; flex-direction: column; min-width: 0; }
    b { font-size: 14px; font-weight: 600; }
    small { font-size: 12px; color: var(--muted); }
  `,
})
export class UiListItemComponent {
  readonly icon = input.required<string>();
  readonly title = input.required<string>();
  readonly detail = input<string>('');
  readonly tone = input<'lilac' | 'green' | 'yellow' | 'pink' | 'blue'>('lilac');
}

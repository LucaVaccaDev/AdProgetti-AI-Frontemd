import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** White card (GRAFICA §5.2) or blue highlight box (§5.15). Header action goes in the `[cardAction]` slot. */
@Component({
  selector: 'ui-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-tone]': 'tone()' },
  template: `
    @if (title() || hasAction()) {
      <header>
        <h2>{{ title() }}</h2>
        <div class="action"><ng-content select="[cardAction]" /></div>
      </header>
    }
    <ng-content />
  `,
  styles: `
    :host { display: block; min-width: 0; padding: var(--s3); border-radius: var(--radius-card); background: var(--bg-card); box-shadow: var(--shadow-card); }
    :host([data-tone='blue']) { background: var(--blue); color: var(--blue-on); }
    header { display: flex; align-items: center; justify-content: space-between; gap: var(--s2); margin-bottom: var(--s2); }
    h2 { font-size: 17px; font-weight: 600; }
    .action { display: flex; align-items: center; gap: var(--s1); color: var(--muted); font-size: 12px; }
    :host([data-tone='blue']) .action { color: var(--blue-on-2); }
  `,
})
export class UiCardComponent {
  readonly title = input<string>('');
  readonly tone = input<'white' | 'blue'>('white');
  /** Reserve the header row even without a title, when only an action is projected. */
  readonly hasAction = input(false);
}

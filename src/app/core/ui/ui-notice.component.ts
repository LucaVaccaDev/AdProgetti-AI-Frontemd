import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from './icon.component';

/** Yellow notice with an action in the `[noticeAction]` slot (documents that cannot be downloaded, Allegato E.2). */
@Component({
  selector: 'ui-notice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  host: { role: 'note' },
  template: `
    <app-icon name="alert" [size]="20" />
    <div class="txt"><b>{{ title() }}</b><p>{{ text() }}</p></div>
    <div class="act"><ng-content select="[noticeAction]" /></div>
  `,
  styles: `
    :host { display: flex; align-items: center; gap: var(--s2); padding: var(--s2) var(--s3); border-radius: var(--radius-ctl); background: var(--lv-mid-bg); color: var(--text); }
    .txt { flex: 1; min-width: 0; }
    b { font-size: 15px; font-weight: 600; }
    p { margin: 2px 0 0; font-size: 14px; color: var(--text-2); }
    @media (max-width: 767px) { :host { flex-wrap: wrap; } .act { width: 100%; } }
  `,
})
export class UiNoticeComponent {
  readonly title = input.required<string>();
  readonly text = input.required<string>();
}

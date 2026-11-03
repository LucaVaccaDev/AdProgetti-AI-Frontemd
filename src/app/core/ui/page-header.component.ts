import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Page header, docs/MENU_E_PAGINE.md §1: category path, title, page actions on the right (projected). */
@Component({
  selector: 'app-page-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div>
      <span class="muted">{{ category() }}</span>
      <h1 class="page-title">{{ title() }}</h1>
      @if (subtitle()) {
        <span class="muted">{{ subtitle() }}</span>
      }
    </div>
    <div class="actions"><ng-content /></div>
  `,
  styles: `
    :host { display: flex; align-items: flex-end; justify-content: space-between; flex-wrap: wrap; gap: var(--s2); margin-bottom: var(--s2); }
    .actions { display: flex; align-items: center; flex-wrap: wrap; gap: var(--s1); }
    @media (max-width: 767px) { :host ::ng-deep .page-title { font-size: 26px; } }
  `,
})
export class PageHeaderComponent {
  readonly category = input.required<string>();
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
}

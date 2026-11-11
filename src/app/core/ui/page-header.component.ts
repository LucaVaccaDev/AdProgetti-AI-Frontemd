import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input } from '@angular/core';
import { PageContext } from './page-context';

/**
 * Page header, docs/MENU_E_PAGINE.md §1. Title and subtitle are drawn by the shell header (next to date and notifications);
 * this component hands them over and renders only the page actions (projected).
 */
@Component({
  selector: 'app-page-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="actions"><ng-content /></div>`,
  styles: `
    :host { display: block; }
    .actions { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: var(--s1); margin-bottom: var(--s2); }
    .actions:empty { display: none; }
  `,
})
export class PageHeaderComponent {
  readonly category = input.required<string>();
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');

  private readonly ctx = inject(PageContext);

  constructor() {
    effect(() => this.ctx.set(this, this.title(), [this.category(), this.subtitle()].filter(Boolean).join(' · ') || null));
    inject(DestroyRef).onDestroy(() => this.ctx.release(this));
  }
}

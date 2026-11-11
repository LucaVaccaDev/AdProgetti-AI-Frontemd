import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Table styles (GRAFICA §5.13). Wrap a native `<table>`; codes and protocol numbers use the `nowrap` class. */
@Component({
  selector: 'ui-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<div class="scroll"><ng-content /></div>',
  styles: `
    :host { display: block; }
    .scroll { overflow-x: auto; }
    :host ::ng-deep table { width: 100%; border-collapse: collapse; }
    :host ::ng-deep th { padding: var(--s1) var(--s1); text-align: left; font-size: 11px; font-weight: 400; color: var(--muted); }
    :host ::ng-deep td { padding: 12px var(--s1); border-top: 1px solid var(--track); font-size: 14px; vertical-align: top; }
    :host ::ng-deep td small { display: block; font-size: 11px; color: var(--muted); }
    :host ::ng-deep .nowrap { white-space: nowrap; }
  `,
})
export class UiTableComponent {}

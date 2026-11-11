import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

export interface UiTab {
  id: string;
  label: string;
  /** Optional count shown after the label ("Criticità · 4"). */
  count?: number;
}

/** Filter pills (GRAFICA §5.4). Selected = solid blue. Two-way: `[(selected)]`. */
@Component({
  selector: 'ui-tabs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="tablist" [attr.aria-label]="label()">
      @for (t of tabs(); track t.id) {
        <button type="button" role="tab" [attr.aria-selected]="t.id === selected()" [class.on]="t.id === selected()" (click)="selected.set(t.id)">
          {{ t.label }}@if (t.count !== undefined) { · {{ t.count }} }
        </button>
      }
    </div>
  `,
  styles: `
    div { display: flex; flex-wrap: wrap; gap: var(--s1); }
    button { height: 36px; padding: 0 var(--s2); border: 0; border-radius: var(--radius-pill); background: transparent; color: var(--text-2); font-size: 13px; cursor: pointer; }
    button.on { background: var(--blue); color: var(--blue-on); font-weight: 600; }
  `,
})
export class UiTabsComponent {
  readonly tabs = input.required<readonly UiTab[]>();
  readonly label = input.required<string>();
  readonly selected = model.required<string>();
}

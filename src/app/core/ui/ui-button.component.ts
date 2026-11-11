import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type UiButtonVariant = 'primary' | 'secondary' | 'on-blue' | 'icon';

/** Buttons, docs/GRAFICA.md §5.3. Use as `<button uiButton variant="primary">`; keeps native semantics. */
@Component({
  selector: 'button[uiButton], a[uiButton]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ui-btn', '[attr.data-variant]': 'variant()' },
  template: '<ng-content />',
  styles: `
    :host { display: inline-flex; align-items: center; justify-content: center; gap: var(--s1); height: 40px; padding: 0 var(--s3);
      border: 1px solid transparent; border-radius: var(--radius-pill); font-size: 13px; font-weight: 600; text-decoration: none; white-space: nowrap; cursor: pointer; }
    :host([data-variant='primary']) { background: var(--blue); color: var(--blue-on); }
    :host([data-variant='secondary']) { background: var(--bg-card); border-color: var(--blue-line); color: var(--blue); }
    :host([data-variant='on-blue']) { background: var(--bg-card); color: var(--blue); }
    :host([data-variant='icon']) { width: 40px; padding: 0; border-radius: 50%; background: var(--bg-card); border-color: var(--blue-line); color: var(--blue); }
    :host(:hover:not(:disabled)) { filter: brightness(0.96); }
    :host(:disabled) { opacity: 0.5; cursor: not-allowed; }
  `,
})
export class UiButtonComponent {
  readonly variant = input<UiButtonVariant>('primary');
}

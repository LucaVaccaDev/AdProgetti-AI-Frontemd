import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Lilac header (GRAFICA §5.1): title, projected text and actions; the radial decoration lives only here. */
@Component({
  selector: 'ui-hero',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="body">
      <div class="tags"><ng-content select="[heroTags]" /></div>
      <h2>{{ title() }}</h2>
      <div class="text"><ng-content /></div>
      <div class="actions"><ng-content select="[heroAction]" /></div>
    </div>
    <span class="deco" aria-hidden="true"></span>
  `,
  styles: `
    :host { position: relative; display: block; overflow: hidden; padding: var(--s4); border-radius: var(--radius-card); background: var(--hero-gradient); }
    .body { position: relative; max-width: 640px; }
    .tags:empty { display: none; }
    h2 { font-size: 30px; font-weight: 600; letter-spacing: -0.02em; }
    .text { margin-top: var(--s1); color: var(--text-2); font-size: 16px; }
    .actions { margin-top: var(--s2); display: flex; flex-wrap: wrap; gap: var(--s1); }
    .deco { position: absolute; right: -48px; top: -24px; width: 240px; height: 240px; border-radius: 50%;
      background: repeating-conic-gradient(var(--lilac-mid) 0 4deg, var(--lilac-1) 4deg 8deg); opacity: 0.7; }
    @media (max-width: 767px) { :host { padding: var(--s3); } h2 { font-size: 26px; } .deco { display: none; } }
  `,
})
export class UiHeroComponent {
  readonly title = input.required<string>();
}

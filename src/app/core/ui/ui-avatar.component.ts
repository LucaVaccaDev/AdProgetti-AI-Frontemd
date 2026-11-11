import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { initialsOf } from './initials';

/** Avatar with initials and presence dot (GRAFICA §4, MENU §3). Tone changes only the soft background. */
@Component({
  selector: 'ui-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-tone]': 'tone()', '[style.--size.px]': 'size()', role: 'img', '[attr.aria-label]': 'label()' },
  template: `
    <span class="ini" aria-hidden="true">{{ initials() }}</span>
    @if (presence() !== 'none') {
      <i [class.on]="presence() === 'online'"></i>
    }
  `,
  styles: `
    :host { position: relative; display: inline-grid; place-items: center; flex: none; width: var(--size, 32px); height: var(--size, 32px);
      border-radius: 50%; background: var(--blue-soft); color: var(--blue); font-size: 12px; font-weight: 600; }
    :host([data-tone='lilac']) { background: var(--lilac-2); color: var(--text); }
    :host([data-tone='green']) { background: var(--lv-low-bg); color: var(--lv-low-fg); }
    :host([data-tone='pink']) { background: var(--lv-high-bg); color: var(--lv-high-fg); }
    :host([data-tone='yellow']) { background: var(--lv-mid-bg); color: var(--lv-mid-fg); }
    i { position: absolute; right: 0; bottom: 0; width: 10px; height: 10px; border-radius: 50%; background: var(--muted); border: 2px solid var(--bg-card); }
    i.on { background: var(--ok); }
  `,
})
export class UiAvatarComponent {
  readonly name = input.required<string>();
  readonly presence = input<'online' | 'offline' | 'none'>('none');
  readonly tone = input<'blue' | 'lilac' | 'green' | 'pink' | 'yellow'>('blue');
  readonly size = input(32);
  protected readonly initials = computed(() => initialsOf(this.name()));
  protected readonly label = computed(() => `${this.name()}${this.presence() === 'online' ? ', online' : this.presence() === 'offline' ? ', non collegato' : ''}`);
}

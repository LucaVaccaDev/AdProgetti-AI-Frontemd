import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const PATHS: Record<string, string[]> = {
  home: ['m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z'],
  message: ['M21 11.5a8.4 8.4 0 0 1-.9 3.8A8.5 8.5 0 0 1 12.5 20a8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 8.7 3.9a8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z'],
  spark: ['m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z'],
  mail: ['M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', 'm3 7 9 6 9-6'],
  calendar: ['M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', 'M7 3v4M17 3v4M3 10h18'],
  clock: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M12 7v5l3.5 2'],
  check: ['M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z', 'm7.5 12 3 3 6-6'],
  folder: ['M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'],
  file: ['M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10z', 'M13 3v7h7M8 14h8M8 17h6'],
  trophy: ['M8 4h8v8a4 4 0 0 1-8 0zM8 6H4v3a4 4 0 0 0 4 4M16 6h4v3a4 4 0 0 1-4 4M12 16v4M8 21h8'],
  cube: ['m12 2 9 5v10l-9 5-9-5V7zM12 12 3 7m9 5 9-5m-9 5v10'],
  image: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'm21 15-5-5L5 21'],
  book: ['M12 7c-4-3-6-3-9-2v14c3-1 5-1 9 2 4-3 6-3 9-2V5c-3-1-5-1-9 2zM12 7v14'],
  users: ['M9 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', 'M3 20v-2a6 6 0 0 1 12 0v2M17 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5'],
  shield: ['m12 2 9 4v6c0 5-3.5 8-9 10-5.5-2-9-5-9-10V6z', 'm8 12 3 3 5-6'],
  palette: ['M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 2-2c0-.7-.3-1.2-.3-1.7 0-1.3 1-2.3 2.3-2.3h1a3 3 0 0 0 3-3c0-5-4-9-9-9z'],
  bot: ['M8 7h8a4 4 0 0 1 4 4v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-5a4 4 0 0 1 4-4z', 'M12 3v4m-5 6h1m8 0h1M9 17h6'],
  menu: ['M4 6h16M4 12h16M4 18h16'],
  x: ['M5 5 19 19M19 5 5 19'],
  logout: ['M9 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4', 'M16 17l5-5-5-5M21 12H9'],
  plug: ['M9 2v5M15 2v5M6 7h12v4a6 6 0 0 1-12 0zM12 17v5'],
  plus: ['M12 5v14M5 12h14'],
  dashboard: ['M4 4h6v7H4zM14 4h6v4h-6zM14 12h6v8h-6zM4 15h6v5H4z'],
  camera: ['M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z', 'M12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z'],
  search: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'm20 20-4-4'],
  bell: ['M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7z', 'M10 20a2 2 0 0 0 4 0'],
  upload: ['M12 16V4m-4 4 4-4 4 4', 'M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3'],
  building: ['M4 21V9l8-5 8 5v12M9 21v-6h6v6'],
  chevronLeft: ['m15 5-7 7 7 7'],
  chevronRight: ['m9 5 7 7-7 7'],
  arrowRight: ['M5 12h14m-6-6 6 6-6 6'],
  arrowUpRight: ['M7 17 17 7M8 7h9v9'],
  tick: ['m5 12.5 4.5 4.5L19 7.5'],
  alert: ['m12 3 10 18H2z', 'M12 10v4.5M12 17.5v.01'],
  bookmark: ['M6 4h12v17l-6-4-6 4z'],
  filter: ['M3 5h18l-7 8v6l-4-2v-4z'],
  briefcase: ['M4 8h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z', 'M9 8V5h6v3'],
};

/** Static SVG icons built from fixed path data (no innerHTML). */
@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      @for (d of paths(); track d) {
        <path [attr.d]="d" />
      }
    </svg>
  `,
  styles: ':host{display:inline-flex;flex-shrink:0} svg{display:block}',
})
export class IconComponent {
  readonly name = input.required<string>();
  readonly size = input(16);
  protected readonly paths = computed(() => PATHS[this.name()] ?? []);
}

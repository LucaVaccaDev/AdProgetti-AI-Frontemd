import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { IconComponent } from './icon.component';
import { formatMonthYear } from './it-format';

/** An event reduced to what the month grid needs. */
export interface CalendarDay {
  /** Local date as yyyy-mm-dd. */
  date: string;
}

const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const WEEKDAYS = ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'];

/** Month grid, Monday first, docs/GRAFICA.md §5.8. Purely presentational: events come from the caller. */
@Component({
  selector: 'app-month-calendar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="nav">
      <button class="icon-only" type="button" aria-label="Mese precedente" (click)="shift(-1)"><app-icon name="chevronLeft" /></button>
      <h3>{{ title() }}</h3>
      <button class="icon-only" type="button" aria-label="Mese successivo" (click)="shift(1)"><app-icon name="chevronRight" /></button>
    </div>
    <div class="grid" role="grid" [attr.aria-label]="title()">
      @for (w of weekdays; track w) {
        <span class="wd" role="columnheader">{{ w }}</span>
      }
      @for (c of cells(); track c.key) {
        @if (c.day) {
          <button type="button" class="cell" role="gridcell" [class.selected]="c.key === selected()"
            [attr.aria-label]="c.day + (c.count ? ', ' + c.count + (c.count === 1 ? ' impegno' : ' impegni') : '')"
            [attr.aria-pressed]="c.key === selected()" (click)="pick(c.key)">
            <span class="num" [class.has]="c.count > 0" [class.today]="c.today">{{ c.day }}</span>
            @if (c.count) {
              <small>{{ c.count }} {{ c.count === 1 ? 'impegno' : 'impegni' }}</small>
            }
          </button>
        } @else {
          <span class="cell blank" role="gridcell"></span>
        }
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .nav { display: flex; align-items: center; justify-content: space-between; margin-bottom: var(--s1); }
    .nav h3 { font-size: 17px; }
    .grid { display: grid; grid-template-columns: repeat(7, 1fr); text-align: center; }
    .wd { font-size: 12px; color: var(--text-muted); padding: var(--s1) 0; }
    .cell { height: 72px; display: flex; flex-direction: column; align-items: center; gap: 2px; padding-top: 4px; border: 0; background: transparent; border-radius: 20px; }
    .cell.blank { pointer-events: none; }
    .cell.selected { background: var(--surface-selected); }
    .num { width: 32px; height: 32px; display: grid; place-items: center; border-radius: 50%; }
    .num.has { background: var(--ad-blue-soft); color: var(--ad-blue); font-weight: 600; }
    .num.today { background: var(--ad-blue); color: var(--on-accent); font-weight: 600; }
    small { font-size: 11px; color: var(--text-muted); }
    @media (max-width: 767px) { .cell { height: 56px; } small { display: none; } }
  `,
})
export class MonthCalendarComponent {
  readonly events = input<readonly CalendarDay[]>([]);
  /** Fixed "today", injectable for tests. */
  readonly today = input<Date>(new Date());
  readonly selectedChange = output<string>();
  readonly monthChange = output<Date>();

  protected readonly weekdays = WEEKDAYS;
  private readonly visible = signal<Date | null>(null);
  protected readonly selected = signal<string | null>(null);

  private readonly first = computed(() => {
    const t = this.today();
    return this.visible() ?? new Date(t.getFullYear(), t.getMonth(), 1);
  });
  protected readonly title = computed(() => formatMonthYear(this.first()));

  protected readonly cells = computed(() => {
    const first = this.first();
    const counts = new Map<string, number>();
    for (const e of this.events()) counts.set(e.date, (counts.get(e.date) ?? 0) + 1);
    const lead = (first.getDay() + 6) % 7; // Monday = 0
    const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const todayKey = key(this.today());
    const out: { key: string; day: number | null; count: number; today: boolean }[] = [];
    for (let i = 0; i < lead; i++) out.push({ key: `b${i}`, day: null, count: 0, today: false });
    for (let d = 1; d <= days; d++) {
      const k = key(new Date(first.getFullYear(), first.getMonth(), d));
      out.push({ key: k, day: d, count: counts.get(k) ?? 0, today: k === todayKey });
    }
    return out;
  });

  protected shift(delta: number): void {
    const f = this.first();
    const next = new Date(f.getFullYear(), f.getMonth() + delta, 1);
    this.visible.set(next);
    this.selected.set(null);
    this.monthChange.emit(next);
  }

  protected pick(k: string): void {
    this.selected.set(this.selected() === k ? null : k);
    this.selectedChange.emit(this.selected() ?? '');
  }
}

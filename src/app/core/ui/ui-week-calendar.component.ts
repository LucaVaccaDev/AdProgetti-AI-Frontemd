import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { IconComponent } from './icon.component';
import { formatMonthYear } from './it-format';

const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

/** Week strip of the Panoramica (GRAFICA §5.12): today in a vertical blue pill, dots under days with events. Presentational. */
@Component({
  selector: 'ui-week-calendar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="head">
      <h3>{{ title() }}</h3>
      <span>
        <button type="button" aria-label="Settimana precedente" (click)="shift(-1)"><app-icon name="chevronLeft" /></button>
        <button type="button" aria-label="Settimana successiva" (click)="shift(1)"><app-icon name="chevronRight" /></button>
      </span>
    </div>
    <div class="days">
      @for (d of days(); track d.key) {
        <span class="day" [class.today]="d.today" [attr.aria-label]="d.aria" [attr.aria-current]="d.today ? 'date' : null">
          <small>{{ d.weekday }}</small>
          <b>{{ d.num }}</b>
          <i [class.has]="d.has"></i>
        </span>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .head { display: flex; align-items: center; justify-content: space-between; margin-bottom: var(--s2); }
    h3 { font-size: 17px; font-weight: 600; }
    .head span { display: flex; gap: var(--s1); }
    button { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; border: 1px solid var(--blue-line); background: var(--bg-card); color: var(--blue); cursor: pointer; }
    .days { display: grid; grid-template-columns: repeat(7, 1fr); text-align: center; }
    .day { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: var(--s1) 0; border-radius: var(--radius-pill); }
    small { font-size: 12px; color: var(--muted); }
    b { font-size: 15px; font-weight: 600; }
    i { width: 5px; height: 5px; border-radius: 50%; background: transparent; }
    i.has { background: var(--blue); }
    .day.today { background: var(--blue); color: var(--blue-on); }
    .day.today small { color: var(--blue-on-2); }
    .day.today i.has { background: var(--blue-on); }
  `,
})
export class UiWeekCalendarComponent {
  /** Fixed "today", injectable for tests. */
  readonly today = input<Date>(new Date());
  /** Local dates (yyyy-mm-dd) that have events. */
  readonly eventDates = input<readonly string[]>([]);
  readonly weekChange = output<Date>();

  private readonly offset = signal(0);
  private readonly monday = computed(() => {
    const t = this.today();
    const lead = (t.getDay() + 6) % 7;
    return new Date(t.getFullYear(), t.getMonth(), t.getDate() - lead + this.offset() * 7);
  });
  protected readonly title = computed(() => formatMonthYear(this.monday()));
  protected readonly days = computed(() => {
    const m = this.monday();
    const has = new Set(this.eventDates());
    const todayKey = key(this.today());
    return WEEKDAYS.map((weekday, i) => {
      const d = new Date(m.getFullYear(), m.getMonth(), m.getDate() + i);
      const k = key(d);
      return { key: k, weekday, num: d.getDate(), today: k === todayKey, has: has.has(k), aria: `${weekday} ${d.getDate()}${has.has(k) ? ', con impegni' : ''}` };
    });
  });

  protected shift(delta: number): void {
    this.offset.update((o) => o + delta);
    this.weekChange.emit(this.monday());
  }
}

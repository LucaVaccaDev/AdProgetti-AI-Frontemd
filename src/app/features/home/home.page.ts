import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { JobsResponse, SystemService, SystemStatus } from '../../core/system/system.service';
import { ROLE_LABELS } from '../../core/nav/nav.config';
import { MonthCalendarComponent } from '../../core/ui/calendar.component';
import { IconComponent } from '../../core/ui/icon.component';
import { initialsOf } from '../../core/ui/initials';
import { formatDateLong, formatMonth, greeting } from '../../core/ui/it-format';

type Scope = 'mine' | 'all';
type EdgeState = 'unknown' | 'connected' | 'disconnected';

/**
 * Panoramica, docs/MENU_E_PAGINE.md §3. The data sources (calendar, protocols, tenders, jobs) do not exist in the
 * Hub yet, so every block shows an honest empty state instead of sample figures (capitolato sez. 39).
 */
@Component({
  selector: 'app-home-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, MonthCalendarComponent],
  template: `
    <header class="head">
      <div>
        <span class="muted">{{ dateLabel() }}</span>
        <h1 class="page-title">{{ greetingLabel() }}, {{ auth.user()?.displayName }}</h1>
      </div>
      <div class="tools">
        <label class="search"><app-icon name="search" /><span class="sr">Cerca</span>
          <input type="search" placeholder="Cerca in commesse, protocolli, gare" disabled />
        </label>
        <button class="icon-only" type="button" aria-label="Notifiche" disabled><app-icon name="bell" /></button>
        <div class="me">
          <span class="avatar solid" aria-hidden="true">{{ initials() }}</span>
          <span><b>{{ auth.user()?.displayName }}</b><small>{{ roleLabel() }}</small></span>
        </div>
      </div>
    </header>

    <section class="card accent since" aria-label="Da ieri">
      <div class="since-text"><b>Da ieri</b><span>Nessuna novità da mostrare.</span></div>
      <div class="since-actions">
        <button class="btn" type="button" disabled><app-icon name="calendar" />Nuovo appuntamento</button>
        <button class="btn" type="button" disabled><app-icon name="upload" />Carica gara</button>
        <a class="btn btn-light" routerLink="/bim"><app-icon name="cube" />Apri modellazione BIM</a>
      </div>
    </section>

    <div class="grid-2 row">
      <section class="card" aria-label="Calendario">
        <div class="cal-head">
          <div class="segmented" role="group" aria-label="Filtro impegni">
            <button type="button" [attr.aria-pressed]="scope() === 'mine'" (click)="scope.set('mine')">Solo i miei</button>
            <button type="button" [attr.aria-pressed]="scope() === 'all'" (click)="scope.set('all')">Tutto lo studio</button>
          </div>
          <span class="muted">0 impegni</span>
        </div>
        <app-month-calendar [events]="[]" (selectedChange)="selectedDay.set($event)" />
      </section>

      <section class="card" aria-label="Impegni del mese">
        <div class="card-head">
          <div><h2>Impegni di {{ monthName() }}</h2>
            @if (selectedDay()) { <span class="muted">Selezionato: {{ selectedDay() }}</span> }</div>
          <a routerLink="/calendario">Apri calendario</a>
        </div>
        <p class="empty">Nessun impegno in calendario.</p>
      </section>
    </div>

    <div class="grid-3 row">
      <section class="card accent"><span class="kpi-label">Email da verificare</span><div class="kpi-value">–</div><span class="muted">Dato non ancora disponibile</span></section>
      <section class="card"><span class="kpi-label">Gare nuove da valutare</span><div class="kpi-value">–</div><span class="muted">Dato non ancora disponibile</span></section>
      <section class="card"><span class="kpi-label">Le tue attività aperte</span><div class="kpi-value">–</div><span class="muted">Dato non ancora disponibile</span></section>
    </div>

    <div class="grid-3 row">
      <section class="card"><div class="card-head"><h2>Le tue commesse</h2><a routerLink="/commesse">Tutte</a></div><p class="empty">Nessuna commessa da mostrare.</p></section>
      <section class="card"><div class="card-head"><h2>Gare in corso</h2><a routerLink="/gare">Tutte</a></div><p class="empty">Nessuna gara in corso.</p></section>
      <section class="card"><div class="card-head"><h2>Ultimi protocolli</h2><a routerLink="/segreteria">Protocollo</a></div><p class="empty">Nessun protocollo registrato.</p></section>
    </div>

    @if (showSystem()) {
      <section class="card system row" aria-label="Sistema">
        <b>Sistema</b>
        <span><i class="dot" [class.on]="edge() === 'connected'"></i>{{ edgeLabel() }}</span>
        <span><i class="dot" [class.on]="jobsKnown()"></i>{{ jobsLabel() }}</span>
        <span><i class="dot" [class.on]="nasState() === 'UP'"></i>{{ nasLabel() }}</span>
        <span><i class="dot" [class.on]="aiUp()"></i>{{ aiLabel() }}</span>
        <span><i class="dot"></i>Caselle email non collegate</span>
        <span><i class="dot"></i>Registro Excel non disponibile</span>
      </section>
    }
  `,
  styles: `
    .head { display: flex; align-items: flex-end; justify-content: space-between; flex-wrap: wrap; gap: var(--s2); margin-bottom: var(--s2); }
    .tools { display: flex; align-items: center; gap: var(--s2); }
    .search { position: relative; margin: 0; width: 300px; }
    .search app-icon { position: absolute; left: var(--s2); top: 12px; color: var(--text-muted); }
    .search input { padding-left: 44px; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    .me { display: flex; align-items: center; gap: var(--s1); }
    .me b { display: block; font-weight: 400; }
    .me small { color: var(--text-muted); font-size: 12px; }
    .row { margin-top: var(--s2); }
    .since { display: flex; flex-direction: column; gap: var(--s2); padding: var(--s3); }
    .since-text { display: flex; flex-wrap: wrap; gap: var(--s3); }
    .since-actions { display: flex; flex-wrap: wrap; gap: var(--s1); }
    .cal-head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: var(--s1); margin-bottom: var(--s1); }
    .system { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s1) var(--s3); padding: var(--s2) var(--s3); }
    .system span { display: inline-flex; align-items: center; gap: var(--s1); }
    @media (max-width: 1023px) { .search { width: 100%; } .tools { flex-wrap: wrap; width: 100%; } }
  `,
})
export class HomePage {
  protected readonly auth = inject(AuthService);
  private readonly now = new Date();

  protected readonly scope = signal<Scope>('mine');
  protected readonly selectedDay = signal<string>('');
  protected readonly dateLabel = computed(() => formatDateLong(this.now));
  protected readonly greetingLabel = computed(() => greeting(this.now));
  protected readonly monthName = computed(() => formatMonth(this.now));
  protected readonly initials = computed(() => initialsOf(this.auth.user()?.displayName ?? ''));
  protected readonly roleLabel = computed(() =>
    (this.auth.user()?.roles ?? []).map((r) => ROLE_LABELS[r] ?? r).join(' · '),
  );
  protected readonly showSystem = computed(() => this.auth.hasPermission('SYSTEM_READ'));

  private readonly status = toSignal(
    inject(SystemService).status().pipe(catchError(() => of<SystemStatus | null>(null))),
    { initialValue: undefined },
  );
  protected readonly edge = computed((): EdgeState => {
    const s = this.status();
    return !s ? 'unknown' : s.edgeConnected ? 'connected' : 'disconnected';
  });
  private readonly jobs = toSignal(
    inject(SystemService).jobs().pipe(catchError(() => of<JobsResponse | null>(null))),
    { initialValue: undefined },
  );
  protected readonly jobsKnown = computed(() => !!this.jobs()?.available);
  protected readonly jobsLabel = computed(() => {
    const c = this.jobs()?.data?.counts;
    return c ? `Lavori: ${c.queued} in coda, ${c.running} in corso` : 'Lavori: nessun dato';
  });
  private readonly ollama = computed(() => {
    const s = this.status();
    return s?.edgeConnected ? s.edgeServices.find((x) => x.name.toLowerCase() === 'ollama')?.state : undefined;
  });
  protected readonly nasState = computed(() => {
    const s = this.status();
    return s?.edgeConnected ? s.edgeServices.find((x) => x.name === 'nas')?.state : undefined;
  });
  protected readonly nasLabel = computed(() => {
    switch (this.nasState()) {
      case 'UP': return 'NAS collegato';
      case 'DEGRADED': return 'NAS parzialmente raggiungibile';
      case 'DOWN': return 'NAS non raggiungibile';
      case 'NOT_CONFIGURED': return 'NAS non configurato';
      default: return 'NAS non disponibile';
    }
  });
  protected readonly aiUp = computed(() => this.ollama() === 'UP');
  protected readonly aiLabel = computed(() => {
    switch (this.ollama()) {
      case 'UP': return 'AI locale attiva';
      case 'DOWN': return 'AI locale non risponde';
      case 'DEGRADED': return 'AI locale con problemi';
      default: return 'AI locale non disponibile';
    }
  });
  protected readonly edgeLabel = computed(() =>
    this.edge() === 'connected' ? 'Studio collegato' : this.edge() === 'disconnected' ? 'Studio non collegato' : 'Stato dello studio non disponibile',
  );
}

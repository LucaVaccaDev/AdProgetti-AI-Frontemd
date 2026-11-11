import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { JobsResponse, SystemService, SystemStatus } from '../../core/system/system.service';
import { ROLE_LABELS } from '../../core/nav/nav.config';
import { IconComponent, UiAvatarComponent, UiButtonComponent, UiCardComponent, UiHeroComponent, UiPillComponent, UiStatComponent, UiWeekCalendarComponent } from '../../core/ui/ui';
import { greeting } from '../../core/ui/it-format';

type EdgeState = 'unknown' | 'connected' | 'disconnected';

/**
 * Panoramica, docs/MENU_E_PAGINE.md §3. The data sources (calendar, protocols, tenders, jobs) do not exist in the
 * Hub yet, so every block shows an honest empty state instead of sample figures (capitolato sez. 39).
 */
@Component({
  selector: 'app-home-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, UiAvatarComponent, UiButtonComponent, UiCardComponent, UiHeroComponent, UiPillComponent, UiStatComponent, UiWeekCalendarComponent],
  template: `
    <div class="layout">
      <div class="main">
        <ui-hero [title]="greetingLabel() + ' ' + firstName() + '.'">
          Nessuna novità da mostrare: email da protocollare, gare in scadenza e soccorsi istruttori compariranno qui quando i dati dello studio saranno collegati.
          <a uiButton variant="primary" heroAction routerLink="/calendario"><app-icon name="arrowRight" />Vedi cosa fare oggi</a>
        </ui-hero>

        <div class="trio">
          <ui-card title="Utenti online">
            <!-- Presence is not provided by the Hub yet: only the signed-in user is known to be online. -->
            <ul class="people">
              <li>
                <ui-avatar [name]="auth.user()?.displayName ?? ''" presence="online" tone="lilac" [size]="48" />
                <b>{{ firstName() }}</b><small>{{ roleLabel() }}</small>
              </li>
            </ul>
            <p class="note">Gli altri utenti compariranno quando la presenza sarà disponibile.</p>
          </ui-card>

          <ui-card>
            <a cardAction class="more" routerLink="/segreteria" aria-label="Apri la Segreteria"><app-icon name="arrowRight" /></a>
            <ui-stat label="Protocolli della settimana" [value]="null" />
          </ui-card>

          <ui-card>
            <a cardAction class="more" routerLink="/gare" aria-label="Apri le Gare"><app-icon name="arrowRight" /></a>
            <ui-stat label="Gare compatibili" [value]="null" />
          </ui-card>
        </div>

        <ui-card title="Nuove gare per lo studio">
          <a cardAction uiButton variant="secondary" routerLink="/gare">Tutte le gare <app-icon name="arrowRight" /></a>
          <p class="empty">Nessuna gara da mostrare. Le gare più rilevanti compariranno qui con l’indicatore di fattibilità.</p>
        </ui-card>

        @if (showSystem()) {
          <ui-card title="Sistema" class="system">
            <ul>
              <li><i class="dot" [class.on]="edge() === 'connected'"></i>{{ edgeLabel() }}</li>
              <li><i class="dot" [class.on]="jobsKnown()"></i>{{ jobsLabel() }}</li>
              <li><i class="dot" [class.on]="nasState() === 'UP'"></i>{{ nasLabel() }}</li>
              <li><i class="dot" [class.on]="aiUp()"></i>{{ aiLabel() }}</li>
              <li><i class="dot"></i>Caselle email non collegate</li>
              <li><i class="dot"></i>Registro Excel non disponibile</li>
            </ul>
          </ui-card>
        }
      </div>

      <div class="side">
        <ui-card>
          <ui-week-calendar [today]="now" [eventDates]="[]" />
          <h3 class="sub">In arrivo <small>7 giorni</small></h3>
          <p class="empty">Nessun impegno in arrivo.</p>
        </ui-card>

        <ui-card title="Prossimo protocollo">
          <ui-pill cardAction tone="lilac">{{ nextRun() }}</ui-pill>
          <p class="note">L’anteprima compare 15 minuti prima dell’elaborazione, con conferma in un clic. Non è ancora attiva.</p>
        </ui-card>
      </div>
    </div>
  `,
  styles: `
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: var(--s3); align-items: start; }
    .main, .side { display: flex; flex-direction: column; gap: var(--s3); min-width: 0; }
    .trio { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--s2); }
    .people { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: var(--s2); }
    .people li { display: flex; flex-direction: column; align-items: center; gap: 4px; }
    .people small { font-size: 12px; color: var(--muted); }
    .more { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; border: 1px solid var(--blue-line); color: var(--blue); }
    .note { margin: var(--s2) 0 0; font-size: 12px; color: var(--muted); }
    .sub { display: flex; justify-content: space-between; align-items: baseline; margin-top: var(--s3); padding-bottom: var(--s1); border-bottom: 1px solid var(--track); font-size: 17px; }
    .sub small { font-size: 12px; font-weight: 400; color: var(--muted); }
    .system ul { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: var(--s1) var(--s3); }
    .system li { display: inline-flex; align-items: center; gap: var(--s1); font-size: 13px; }
    @media (max-width: 1279px) { .layout { grid-template-columns: 1fr; } }
    @media (max-width: 767px) { .trio { grid-template-columns: 1fr; } }
  `,
})
export class HomePage {
  protected readonly auth = inject(AuthService);
  protected readonly now = new Date();

  protected readonly greetingLabel = computed(() => greeting(this.now));
  protected readonly firstName = computed(() => (this.auth.user()?.displayName ?? '').split(/\s+/)[0] ?? '');
  protected readonly roleLabel = computed(() =>
    (this.auth.user()?.roles ?? []).map((r) => ROLE_LABELS[r] ?? r).join(' · '),
  );
  /** Next scheduled protocol run (14:30 or 18:30), docs/MENU_E_PAGINE.md §3. */
  protected readonly nextRun = computed(() => {
    const minutes = this.now.getHours() * 60 + this.now.getMinutes();
    return minutes < 14 * 60 + 30 || minutes >= 18 * 60 + 30 ? '14:30' : '18:30';
  });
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

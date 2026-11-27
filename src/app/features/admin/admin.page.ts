import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { User } from '../../core/auth/auth.models';
import { ROLE_LABELS } from '../../core/nav/nav.config';
import { AiModelsResponse, AiUsageResponse, SystemService, SystemStatus } from '../../core/system/system.service';
import { PageHeaderComponent } from '../../core/ui/page-header.component';
import {
  UiAvatarComponent, UiButtonComponent, UiCardComponent, UiListItemComponent, UiPillComponent, UiStatComponent, UiTabsComponent,
} from '../../core/ui/ui';
import { lastAccessLabel, weeklyUsage } from './admin.metrics';

/** Tabs of docs/MENU_E_PAGINE.md §11. A `route` opens the existing page; the others say plainly they are not available yet. */
const TABS: readonly { id: string; label: string; route?: string; permission?: string; brief?: string }[] = [
  { id: 'overview', label: 'Panoramica' },
  { id: 'users', label: 'Utenti e ruoli', route: '/admin/users', permission: 'USERS_MANAGE' },
  { id: 'models', label: 'Modelli AI', route: '/admin/ai-models', permission: 'SYSTEM_READ' },
  { id: 'quotas', label: 'Quote AI online', brief: 'Gruppi testo e immagini, riserva mensile e ripartizione per persona.' },
  { id: 'nas', label: 'NAS e percorsi', route: '/admin/nas', permission: 'SETTINGS_MANAGE' },
  { id: 'autorules', label: 'Scarto automatico gare', route: '/admin/auto-rules', permission: 'SETTINGS_MANAGE' },
  { id: 'stationery', label: 'Carte intestate', brief: 'Carte intestate, modelli Word e registro Excel.' },
  { id: 'backup', label: 'Backup', brief: 'Ultimo backup su NAS ed esterno, prove di ripristino.' },
  { id: 'log', label: 'Registro d’uso', brief: 'Utilizzo dell’AI e azioni degli utenti, senza il contenuto delle chat.' },
];

type Tone = 'green' | 'yellow' | 'pink' | 'lilac';

interface SystemRow {
  icon: string;
  title: string;
  detail: string;
  tone: Tone;
  pill: string;
  pillTone: 'low' | 'mid' | 'high' | 'lilac';
}

@Component({
  selector: 'app-admin-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeaderComponent, RouterLink, UiAvatarComponent, UiButtonComponent, UiCardComponent, UiListItemComponent, UiPillComponent, UiStatComponent, UiTabsComponent],
  template: `
    <app-page-header category="Studio" title="Amministrazione" subtitle="Solo amministratori" />
    <ui-tabs label="Aree di amministrazione" [tabs]="tabs" [selected]="tab()" (selectedChange)="select($event)" />

    @if (tab() === 'overview') {
      <div class="layout">
        <div class="main">
          <div class="stats">
            <ui-card><ui-stat label="Utenti attivi" [value]="activeUsers()" /></ui-card>
            <ui-card>
              <ui-stat label="Richieste AI · settimana" [value]="usage()?.requests ?? null" [previous]="previous('requests')" />
            </ui-card>
            <ui-card>
              <ui-stat label="Richieste non riuscite · settimana" [value]="usage()?.failed ?? null" [previous]="previous('failed')" [higherIsBetter]="false" />
            </ui-card>
          </div>

          <ui-card title="Utenti e ruoli" [hasAction]="true">
            <a cardAction uiButton variant="secondary" routerLink="/admin/users">Aggiungi utente</a>
            @if (users().length) {
              <table>
                <thead><tr><th>Utente</th><th>Ruolo</th><th>Ultimo accesso</th></tr></thead>
                <tbody>
                  @for (u of shownUsers(); track u.id) {
                    <tr>
                      <td class="who"><ui-avatar [name]="u.displayName" [size]="32" /><span><b>{{ u.displayName }}</b><small>{{ u.username }}</small></span></td>
                      <td>{{ roleNames(u) }}</td>
                      <td>{{ access(u) }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            } @else {
              <p class="muted">Nessun utente da mostrare.</p>
            }
          </ui-card>

          <ui-card title="Altri strumenti">
            <p class="tools">
              <a uiButton variant="secondary" routerLink="/admin/jobs">Lavori</a>
              <a uiButton variant="secondary" routerLink="/admin/docs">Indice documenti</a>
            </p>
          </ui-card>
        </div>

        <div class="side">
          <ui-card title="Stato del sistema">
            @for (r of system(); track r.title) {
              <div class="sys">
                <ui-list-item [icon]="r.icon" [title]="r.title" [detail]="r.detail" [tone]="r.tone" />
                <ui-pill [tone]="r.pillTone">{{ r.pill }}</ui-pill>
              </div>
            }
          </ui-card>
          <ui-card title="Quote AI online">
            <p class="muted">La ripartizione per persona non è ancora disponibile: l’Edge non la invia all’Hub.</p>
          </ui-card>
        </div>
      </div>
    } @else {
      <ui-card [title]="current().label">
        <p class="muted">{{ current().brief }}</p>
        <ui-pill tone="lilac">Non ancora disponibile</ui-pill>
      </ui-card>
    }
  `,
  styles: `
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: var(--s3); align-items: start; margin-top: var(--s2); }
    .main, .side { display: flex; flex-direction: column; gap: var(--s2); min-width: 0; }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: var(--s2); }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    th, td { text-align: left; padding: var(--s1) var(--s1); border-bottom: 1px solid var(--line); vertical-align: middle; }
    th { font-size: 12px; font-weight: 400; color: var(--muted); }
    .who { display: flex; align-items: center; gap: var(--s1); }
    .who span { display: flex; flex-direction: column; }
    small, .muted { color: var(--muted); font-size: 13px; }
    .muted { margin: 0 0 var(--s2); }
    .tools { display: flex; gap: var(--s1); margin: 0; flex-wrap: wrap; }
    .sys { display: flex; align-items: center; justify-content: space-between; gap: var(--s1); border-bottom: 1px solid var(--line); }
    .sys:last-child { border-bottom: 0; }
    .sys ui-list-item { border-bottom: 0; flex: 1; min-width: 0; }
    @media (max-width: 1279px) { .layout { grid-template-columns: 1fr; } }
  `,
})
export class AdminPage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly system$ = inject(SystemService);
  private readonly router = inject(Router);

  protected readonly tabs = TABS.filter((t) => !t.permission || this.auth.hasPermission(t.permission)).map(({ id, label }) => ({ id, label }));
  protected readonly tab = signal('overview');
  protected readonly current = computed(() => TABS.find((t) => t.id === this.tab()) ?? TABS[0]);

  protected readonly users = signal<readonly User[]>([]);
  private readonly status = signal<SystemStatus | null>(null);
  private readonly models = signal<AiModelsResponse | null>(null);
  private readonly usageResponse = signal<AiUsageResponse | null>(null);
  private readonly now = new Date();

  protected readonly shownUsers = computed(() => this.users().slice(0, 5));
  protected readonly activeUsers = computed(() => (this.users().length ? this.users().filter((u) => u.enabled).length : null));
  protected readonly usage = computed(() => {
    const rows = this.usageResponse()?.data?.rows;
    return rows ? weeklyUsage(rows, this.now.toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' })) : null;
  });

  ngOnInit(): void {
    this.http.get<User[]>('/api/admin/users').pipe(catchError(() => of([] as User[]))).subscribe((u) => this.users.set(u));
    this.system$.status().pipe(catchError(() => of(null))).subscribe((s) => this.status.set(s));
    this.system$.models().pipe(catchError(() => of(null))).subscribe((m) => this.models.set(m));
    this.system$.usage().pipe(catchError(() => of(null))).subscribe((u) => this.usageResponse.set(u));
  }

  protected select(id: string): void {
    const tab = TABS.find((t) => t.id === id);
    if (tab?.route) {
      void this.router.navigateByUrl(tab.route);
      return;
    }
    this.tab.set(id);
  }

  protected previous(kind: 'requests' | 'failed'): number | null {
    const u = this.usage();
    if (!u?.hasPreviousWeek) return null;
    return kind === 'requests' ? u.previousRequests : u.previousFailed;
  }

  protected roleNames(u: User): string {
    return u.roles.map((r) => ROLE_LABELS[r] ?? r).join(', ');
  }

  protected access(u: User): string {
    return lastAccessLabel(u.lastLoginAt, this.now);
  }

  protected readonly system = computed<SystemRow[]>(() => {
    const s = this.status();
    const edge = s?.edgeConnected ?? false;
    const service = (name: string) => (edge ? s?.edgeServices.find((x) => x.name.toLowerCase() === name) : undefined);
    const state = (st: string | undefined, ok: string): Pick<SystemRow, 'pill' | 'pillTone' | 'tone'> => {
      switch (st) {
        case 'UP': return { pill: ok, pillTone: 'low', tone: 'green' };
        case 'DEGRADED': return { pill: 'Parziale', pillTone: 'mid', tone: 'yellow' };
        case 'DOWN': return { pill: 'Non raggiungibile', pillTone: 'high', tone: 'pink' };
        case 'NOT_CONFIGURED': return { pill: 'Non configurato', pillTone: 'lilac', tone: 'lilac' };
        default: return { pill: 'Non disponibile', pillTone: 'lilac', tone: 'lilac' };
      }
    };
    const models = this.models()?.data?.models ?? [];
    const memory = models.reduce((sum, m) => sum + (m.loaded ? m.memoryBytes : 0), 0);
    const gb = (n: number) => (n / 1e9).toLocaleString('it-IT', { maximumFractionDigits: 1 });
    const aiDetail = this.models()?.available
      ? `${models.length} ${models.length === 1 ? 'modello' : 'modelli'}${memory ? ` · ${gb(memory)} GB in uso` : ''}`
      : 'Nessun dato dall’Edge';
    return [
      { icon: 'folder', title: 'NAS', detail: 'Archivio e Gare', ...state(service('nas')?.state, 'OK') },
      { icon: 'cube', title: 'AI locale (Ollama)', detail: aiDetail, ...state(service('ollama')?.state, 'OK') },
      { icon: 'plug', title: 'Studio (Edge)', detail: edge ? `Versione ${s?.edgeVersion ?? '—'}` : 'Studio non collegato', ...state(edge ? 'UP' : 'DOWN', 'Collegato') },
      { icon: 'mail', title: 'Caselle email', detail: 'In arrivo con il modulo Segreteria', ...state(undefined, 'OK') },
      { icon: 'upload', title: 'Backup', detail: 'Non ancora configurato', ...state(undefined, 'OK') },
    ];
  });
}

import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../core/auth/auth.service';
import { ASSISTANTS_NAV, NavEntry, ROLE_LABELS, STUDIO_NAV } from '../core/nav/nav.config';
import { IconComponent } from '../core/ui/icon.component';
import { formatDateLong } from '../core/ui/it-format';
import { PageContext } from '../core/ui/page-context';
import { UiAvatarComponent } from '../core/ui/ui-avatar.component';

const WIDE = 1280;
const storageKey = (userId: string) => `zio.sidebar.open.${userId}`;

/** Remembered open/closed state of the sidebar, per user. Only a convenience: it works without storage. */
function readStored(userId: string): boolean | null {
  try {
    const v = localStorage.getItem(storageKey(userId));
    return v === '1' ? true : v === '0' ? false : null;
  } catch {
    return null;
  }
}
function writeStored(userId: string, open: boolean): void {
  try {
    localStorage.setItem(storageKey(userId), open ? '1' : '0');
  } catch {
    /* storage blocked: the choice just does not persist */
  }
}

/**
 * Page frame and transparent collapsible sidebar, docs/GRAFICA.md §3–4 and docs/MENU_E_PAGINE.md §1–2.
 * Entries the user may not open are not rendered (the backend still enforces every permission).
 */
@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, UiAvatarComponent],
  template: `
    @if (drawerOpen()) {
      <button class="overlay" type="button" aria-label="Chiudi il menu" (click)="drawerOpen.set(false)"></button>
    }

    <div class="frame" [class.collapsed]="collapsed()">
      <div class="side" [class.drawer-open]="drawerOpen()">
        <button class="toggle" type="button" [attr.aria-label]="open() ? 'Chiudi la barra laterale' : 'Apri la barra laterale'" [attr.aria-expanded]="open()" (click)="toggle()">
          <app-icon [name]="open() ? 'chevronLeft' : 'chevronRight'" [size]="14" />
        </button>

        <aside class="sidebar" aria-label="Menu dello studio">
          <a class="logo" routerLink="/" aria-label="Zio Pino, AD Progetti srl: vai alla Panoramica" (click)="drawerOpen.set(false)">
            <span class="disc"><img src="logo.png" alt="" /></span>
            <span class="name label"><b>Zio Pino</b><small>AD Progetti srl</small></span>
          </a>

          <!-- Global search is not available yet: shown disabled, never as a working feature. -->
          <label class="search" title="La ricerca globale sarà disponibile con l'indice documentale">
            <app-icon name="search" [size]="18" />
            <span class="sr">Cerca</span>
            <input class="label" type="search" placeholder="Cerca…" disabled />
          </label>

          <nav aria-label="Sezioni">
            <h2 class="group label">Menu</h2>
            @for (item of assistants(); track item.link) {
              <a class="item" [routerLink]="item.link" routerLinkActive="active" ariaCurrentWhenActive="page" [routerLinkActiveOptions]="{ exact: item.link === '/' }"
                [attr.aria-label]="collapsed() ? item.label : null" [attr.title]="collapsed() ? item.label : null" (click)="drawerOpen.set(false)">
                <app-icon [name]="item.icon ?? 'dashboard'" [size]="18" />
                <span class="label">{{ item.label }}</span>
                @if (count(item.link); as n) {
                  <span class="badge" [attr.aria-label]="n + ' da vedere'">{{ n }}</span>
                }
              </a>
            }
            <h2 class="group label">Studio</h2>
            @for (item of studio(); track item.link) {
              <a class="item" [routerLink]="item.link" routerLinkActive="active" ariaCurrentWhenActive="page"
                [attr.aria-label]="collapsed() ? item.label : null" [attr.title]="collapsed() ? item.label : null" (click)="drawerOpen.set(false)">
                <app-icon [name]="item.icon ?? 'folder'" [size]="18" />
                <span class="label">{{ item.label }}</span>
                @if (count(item.link); as n) {
                  <span class="badge" [attr.aria-label]="n + ' da vedere'">{{ n }}</span>
                }
              </a>
            }
          </nav>

          <footer>
            @if (canUseAi()) {
              <a class="alfonzo" routerLink="/chat" aria-label="Chiedi ad Alfonzo" (click)="drawerOpen.set(false)">
                <span class="ai" aria-hidden="true">AI</span>
                <span class="label txt"><b>Chiedi ad Alfon<i>z</i>o</b><small>Commesse, gare, email</small></span>
                <app-icon class="label" name="arrowRight" [size]="16" />
              </a>
            }
            <div class="quota label">
              <small>Quota AI online · dato non ancora disponibile</small>
              <span class="bar" aria-hidden="true"></span>
            </div>
            <div class="me">
              <ui-avatar [name]="auth.user()?.displayName ?? ''" presence="online" [size]="36" />
              <span class="label txt"><b>{{ auth.user()?.displayName }}</b><small>{{ roleLabel() }} · online</small></span>
              <button class="logout label" type="button" aria-label="Esci" title="Esci" (click)="auth.logout()"><app-icon name="logout" [size]="16" /></button>
            </div>
          </footer>
        </aside>
      </div>

      <div class="work">
        <header class="top">
          <button class="burger" type="button" aria-label="Apri il menu" (click)="drawerOpen.set(true)"><app-icon name="menu" [size]="20" /></button>
          <div class="titles">
            <h1>{{ title() }}</h1>
            <p>{{ subtitle() }}</p>
          </div>
          <div class="tools">
            <span class="date"><app-icon name="calendar" [size]="16" />{{ dateShort() }}</span>
            <button class="bell" type="button" aria-label="Notifiche" title="Nessuna notifica" disabled><app-icon name="bell" [size]="18" /></button>
          </div>
        </header>
        <main id="main" tabindex="-1"><router-outlet /></main>
      </div>
    </div>
  `,
  styles: `
    :host { display: block; min-height: 100vh; padding: var(--s2); }
    .frame { display: flex; gap: var(--s3); min-height: calc(100vh - 2 * var(--s2)); padding: var(--s3); border-radius: var(--radius-app); background: var(--bg-app); }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

    /* Sidebar: transparent, separated by a 1 px line (GRAFICA §4) */
    .side { position: relative; flex: none; width: 256px; transition: width 0.2s ease; }
    .collapsed .side { width: 76px; }
    .sidebar { position: sticky; top: var(--s3); display: flex; flex-direction: column; gap: var(--s1); height: calc(100vh - 2 * var(--s2) - 2 * var(--s3)); overflow-y: auto; overflow-x: hidden;
      padding-right: var(--s2); border-right: 1px solid var(--line); background: transparent; }
    .toggle { position: absolute; z-index: 2; top: 88px; right: -14px; display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border-radius: 50%;
      border: 1px solid var(--blue-line); background: var(--bg-card); color: var(--blue); }

    .logo { display: flex; align-items: center; gap: 12px; padding: 0 0 var(--s1); color: var(--text); text-decoration: none; }
    .disc { display: grid; place-items: center; flex: none; width: 42px; height: 42px; border-radius: 50%; background: var(--blue); }
    .disc img { width: 26px; height: auto; }
    .name b { display: block; font-size: 17px; font-weight: 600; line-height: 1.2; }
    .name small, .txt small { display: block; font-size: 11px; color: var(--muted); }

    .search { display: flex; align-items: center; gap: var(--s1); height: 44px; padding: 0 14px; border: 1px solid var(--line); border-radius: var(--radius-ctl); background: var(--bg-card); color: var(--muted); }
    .search input { flex: 1; min-width: 0; height: auto; padding: 0; border: 0; background: transparent; font-size: 14px; }

    nav { display: flex; flex-direction: column; gap: 4px; margin-top: var(--s1); }
    .group { margin: var(--s2) 0 4px var(--s1); font-size: 12px; font-weight: 400; color: var(--muted); }
    .item { position: relative; display: flex; align-items: center; gap: 12px; height: 40px; padding: 0 14px; border: 1px solid transparent; border-radius: 12px;
      color: var(--text-2); font-size: 13.5px; text-decoration: none; }
    .item:hover { background: var(--bg-card); }
    .item.active { background: var(--bg-card); border-color: var(--line); color: var(--text); font-weight: 600; }
    .item.active::before { content: ''; position: absolute; left: -1px; top: 10px; width: 3px; height: 20px; margin-left: -1px; border-radius: 0 3px 3px 0; background: var(--blue); }
    .badge { margin-left: auto; min-width: 22px; padding: 2px 7px; border-radius: var(--radius-pill); background: var(--blue); color: var(--blue-on); font-size: 11px; font-weight: 600; text-align: center; }

    footer { margin-top: auto; display: flex; flex-direction: column; gap: var(--s2); padding-top: var(--s2); }
    .alfonzo { display: flex; align-items: center; gap: 12px; padding: 12px; border: 1px solid var(--line); border-radius: var(--radius-ctl); background: var(--bg-card); color: var(--text); text-decoration: none; }
    .ai { display: grid; place-items: center; flex: none; width: 32px; height: 32px; border-radius: 50%; background: var(--blue); color: var(--blue-on); font-size: 11px; font-weight: 600; }
    .txt { min-width: 0; flex: 1; }
    .txt b { display: block; font-size: 13.5px; font-weight: 600; }
    .alfonzo i { display: inline-block; transform: scaleX(-1); font-style: normal; }
    .quota small { font-size: 11px; color: var(--muted); }
    .bar { display: block; height: 4px; margin-top: 6px; border-radius: var(--radius-pill); background: var(--track); }
    .me { display: flex; align-items: center; gap: 12px; padding-top: var(--s2); border-top: 1px solid var(--line); }
    .logout { display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--muted); }

    /* Closed: icons only */
    .collapsed .label { display: none; }
    .collapsed .sidebar { padding-right: 0; }
    .collapsed .search { justify-content: center; padding: 0; }
    .collapsed .item { justify-content: center; padding: 0; }
    .collapsed .item .badge { display: block; position: absolute; top: 8px; right: 14px; min-width: 0; width: 8px; height: 8px; padding: 0; font-size: 0; }
    .collapsed .alfonzo, .collapsed .me { justify-content: center; padding-left: 0; padding-right: 0; }
    .collapsed .alfonzo { border: 0; background: transparent; }
    .collapsed .logo { justify-content: center; }

    /* Work area */
    .work { flex: 1; min-width: 0; }
    .top { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--s2); margin-bottom: var(--s3); }
    .titles h1 { font-size: 30px; font-weight: 600; letter-spacing: -0.02em; }
    .titles p { margin: 4px 0 0; font-size: 13px; color: var(--muted); min-height: 1em; }
    .tools { display: flex; align-items: center; gap: var(--s1); }
    .date { display: inline-flex; align-items: center; gap: var(--s1); height: 44px; padding: 0 var(--s2); border-radius: var(--radius-pill); background: var(--bg-card); box-shadow: var(--shadow-card); font-size: 14px; }
    .bell { display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: var(--bg-card); box-shadow: var(--shadow-card); color: var(--text); }
    .bell:disabled { cursor: default; }
    .burger, .overlay { display: none; }

    /* Below 1280 px the bar starts closed (set in code); on phones it becomes a drawer */
    @media (max-width: 767px) {
      :host { padding: 0; }
      .frame { display: block; padding: var(--s2); border-radius: 0; min-height: 100vh; }
      .burger { display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: var(--bg-card); color: var(--text); flex: none; }
      .top { align-items: center; }
      .titles { flex: 1; min-width: 0; }
      .titles h1 { font-size: 26px; }
      .date { display: none; }
      .side { position: fixed; z-index: 40; inset: 0 auto 0 0; width: 288px; padding: var(--s3) var(--s2); background: var(--bg-app); border-radius: 0 var(--radius-card) var(--radius-card) 0;
        transform: translateX(-104%); transition: transform 0.2s ease; }
      .side.drawer-open { transform: none; }
      .toggle { display: none; }
      .sidebar { position: static; height: 100%; }
      .collapsed .side { width: 288px; }
      .collapsed .label { display: initial; }
      .overlay { display: block; position: fixed; inset: 0; z-index: 35; border: 0; background: rgba(20, 20, 24, 0.35); }
    }
  `,
})
export class ShellComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly page = inject(PageContext);

  /** Phone drawer. */
  protected readonly drawerOpen = signal(false);
  /** Desktop sidebar: the stored choice of the user, otherwise open from 1280 px of width. */
  protected readonly open = signal(typeof window === 'undefined' ? true : window.innerWidth >= WIDE);
  protected readonly collapsed = computed(() => !this.open());

  /** Counters per menu entry (MENU §2). The Hub provides none yet, so no counter is shown rather than a made-up one. */
  protected readonly counts = signal<Readonly<Record<string, number>>>({});

  protected readonly assistants = computed(() => this.visible(ASSISTANTS_NAV));
  protected readonly studio = computed(() => this.visible(STUDIO_NAV));
  protected readonly canUseAi = computed(() => this.auth.hasPermission('AI_USE'));
  protected readonly roleLabel = computed(() => {
    const roles = this.auth.user()?.roles ?? [];
    return roles.map((r) => ROLE_LABELS[r] ?? r).join(', ') || 'Utente';
  });

  private readonly url = toSignal(
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd), map((e) => e.urlAfterRedirects)),
    { initialValue: this.router.url },
  );
  private readonly current = computed(() => {
    const url = this.url();
    return [...ASSISTANTS_NAV, ...STUDIO_NAV].find((n) => (n.link === '/' ? url === '/' : url.startsWith(n.link))) ?? null;
  });

  /** A page that sets its own title wins; otherwise the menu label and, on the Panoramica, the long date. */
  protected readonly title = computed(() => this.page.title() ?? this.current()?.label ?? 'Amministrazione');
  protected readonly subtitle = computed(() => this.page.subtitle() ?? (this.current()?.link === '/' ? formatDateLong(new Date()) : ''));
  protected readonly dateShort = computed(() => new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date()).replace('.', ''));

  constructor() {
    // Restore the remembered choice once the user is known.
    effect(() => {
      const id = this.auth.user()?.id;
      const stored = id ? readStored(id) : null;
      if (stored !== null) this.open.set(stored);
    });
  }

  protected toggle(): void {
    const next = !this.open();
    this.open.set(next);
    const id = this.auth.user()?.id;
    if (id) writeStored(id, next);
  }

  protected count(link: string): number {
    return this.counts()[link] ?? 0;
  }

  private visible(entries: readonly NavEntry[]): NavEntry[] {
    return entries.filter((e) => e.anyOf === null || e.anyOf.some((p) => this.auth.hasPermission(p)));
  }
}

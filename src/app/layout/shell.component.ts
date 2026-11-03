import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../core/auth/auth.service';
import { ASSISTANTS_NAV, NavEntry, STUDIO_NAV } from '../core/nav/nav.config';
import { IconComponent } from '../core/ui/icon.component';
import { initialsOf } from '../core/ui/initials';

/**
 * Frosted-glass side menu and page frame, docs/MENU_E_PAGINE.md §1–2 and docs/GRAFICA.md §5.1.
 * Entries the user may not open are not rendered (the backend still enforces every permission).
 */
@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent],
  template: `
    <header class="mobile-bar">
      <button class="icon-only" type="button" aria-label="Apri il menu" (click)="menuOpen.set(true)">
        <app-icon name="menu" />
      </button>
      <a class="mini-logo" routerLink="/" aria-label="Panoramica"><img src="logo.png" alt="" /></a>
    </header>

    @if (menuOpen()) {
      <button class="overlay" type="button" aria-label="Chiudi il menu" (click)="menuOpen.set(false)"></button>
    }

    <aside class="sidebar" [class.open]="menuOpen()" aria-label="Menu dello studio">
      <a class="logo" routerLink="/" aria-label="AD Progetti, vai alla Panoramica" (click)="menuOpen.set(false)">
        <img src="logo.png" alt="" />
      </a>
      @if (canUseAi()) {
        <a class="alfonzo" routerLink="/chat" aria-label="AI Alfonzo" (click)="menuOpen.set(false)">
          <b>AI</b> <span aria-hidden="true">Alfon<i>z</i>o</span>
        </a>
      }

      <nav aria-label="Sezioni">
        <h2 class="section">Assistenti</h2>
        @for (item of assistants(); track item.link) {
          <a class="item" [routerLink]="item.link" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: item.link === '/' }" (click)="menuOpen.set(false)">
            <app-icon [name]="item.icon ?? 'dashboard'" />{{ item.label }}
          </a>
        }
        <h2 class="section">Studio</h2>
        @for (item of studio(); track item.link) {
          <a class="item text-only" [routerLink]="item.link" routerLinkActive="active" (click)="menuOpen.set(false)">{{ item.label }}</a>
        }
      </nav>

      <section class="online" aria-label="Utenti online">
        <h2 class="section">Utenti online</h2>
        <!-- Presence is not provided by the Hub yet: only the signed-in user is known to be online. -->
        <div class="person">
          <span class="avatar"><span>{{ initials() }}</span><span class="dot on" aria-hidden="true"></span></span>
          <span><b>{{ auth.user()?.displayName }}</b><small>Online · {{ where() }}</small></span>
        </div>
      </section>

      <footer class="quota">
        <small>Quota AI online del mese</small>
        <span class="bar" aria-hidden="true"></span>
        <small>Dato non ancora disponibile</small>
        <button class="btn btn-ghost" type="button" (click)="auth.logout()">Esci</button>
      </footer>
    </aside>

    <main id="main" tabindex="-1"><router-outlet /></main>
  `,
  styles: `
    :host { display: block; min-height: 100vh; }
    .sidebar { position: fixed; z-index: 40; inset: var(--s2) auto var(--s2) var(--s2); width: 248px; overflow-y: auto;
      display: flex; flex-direction: column; gap: var(--s1); padding: var(--s3) var(--s2) var(--s2);
      background: var(--glass-bg); border: 1px solid var(--glass-border); box-shadow: var(--glass-shadow);
      -webkit-backdrop-filter: var(--glass-blur); backdrop-filter: var(--glass-blur); border-radius: var(--radius-card); }
    .logo { align-self: center; width: 104px; height: 104px; border-radius: 50%; background: var(--ad-blue);
      display: grid; place-items: center; flex: none; }
    .logo img { width: 64px; height: auto; }
    .alfonzo { align-self: center; display: inline-flex; align-items: center; gap: 4px; height: 32px; padding: 0 var(--s2);
      border-radius: var(--radius-pill); background: rgba(255, 255, 255, 0.7); font-size: 12px; text-decoration: none; color: var(--text); margin: var(--s1) 0; }
    .alfonzo b { color: var(--ad-blue); font-weight: 600; }
    .alfonzo i { display: inline-block; transform: scaleX(-1); font-style: normal; }

    nav { display: flex; flex-direction: column; gap: 2px; }
    .section { margin: var(--s2) 0 4px var(--s1); font-size: 12px; font-weight: 400; color: var(--text-muted); }
    .item { display: flex; align-items: center; gap: 12px; height: 40px; padding: 0 var(--s2); border-radius: var(--radius-pill);
      color: var(--text); text-decoration: none; font-size: 14px; }
    .item.text-only { padding-left: var(--s3); }
    .item:hover { background: rgba(255, 255, 255, 0.6); }
    .item.active { background: var(--ad-blue); color: var(--on-accent); font-weight: 600; }

    .online { margin-top: var(--s1); }
    .person { display: flex; align-items: center; gap: 12px; padding: 4px var(--s1); }
    .person b { display: block; font-size: 14px; font-weight: 400; }
    .person small, .quota small { color: var(--text-muted); font-size: 12px; }
    .avatar { position: relative; }
    .avatar .dot { position: absolute; right: -1px; bottom: -1px; width: 10px; height: 10px; border: 2px solid var(--surface-solid); box-sizing: content-box; }

    .quota { margin-top: auto; display: flex; flex-direction: column; gap: 4px; padding: var(--s2) var(--s1) 0; }
    .bar { display: block; height: 4px; border-radius: var(--radius-pill); background: var(--track); }
    .quota .btn { align-self: flex-start; margin-top: var(--s1); padding: 0; color: var(--ad-blue); }

    main { margin-left: calc(248px + var(--s4)); padding: var(--s2) var(--s2) var(--s4) 0; max-width: 1400px; }
    .mobile-bar, .overlay { display: none; }

    @media (max-width: 1023px) { main { max-width: none; } }
    @media (max-width: 767px) {
      .mobile-bar { display: flex; align-items: center; justify-content: space-between; position: sticky; top: 0; z-index: 30;
        height: 56px; padding: 0 var(--s2); background: var(--glass-bg); -webkit-backdrop-filter: var(--glass-blur); backdrop-filter: var(--glass-blur); }
      .mini-logo { width: 40px; height: 40px; border-radius: 50%; background: var(--ad-blue); display: grid; place-items: center; }
      .mini-logo img { width: 26px; height: auto; }
      .sidebar { inset: 0 auto 0 0; border-radius: 0 var(--radius-card) var(--radius-card) 0; transform: translateX(-104%); transition: transform 0.2s ease; }
      .sidebar.open { transform: none; }
      .overlay { display: block; position: fixed; inset: 0; z-index: 35; border: 0; background: rgba(22, 22, 22, 0.35); }
      main { margin-left: 0; padding: var(--s2); }
    }
  `,
})
export class ShellComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly menuOpen = signal(false);

  protected readonly assistants = computed(() => this.visible(ASSISTANTS_NAV));
  protected readonly studio = computed(() => this.visible(STUDIO_NAV));
  protected readonly canUseAi = computed(() => this.auth.hasPermission('AI_USE'));
  protected readonly initials = computed(() => initialsOf(this.auth.user()?.displayName ?? ''));

  private readonly url = toSignal(
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd), map((e) => e.urlAfterRedirects)),
    { initialValue: this.router.url },
  );
  /** Name of the app section the user is currently in (shown under their name in "Utenti online"). */
  protected readonly where = computed(() => {
    const url = this.url();
    const all = [...ASSISTANTS_NAV, ...STUDIO_NAV];
    return all.find((n) => (n.link === '/' ? url === '/' : url.startsWith(n.link)))?.label ?? 'Amministrazione';
  });

  private visible(entries: readonly NavEntry[]): NavEntry[] {
    return entries.filter((e) => e.anyOf === null || e.anyOf.some((p) => this.auth.hasPermission(p)));
  }
}

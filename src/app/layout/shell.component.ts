import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { IconComponent } from '../core/ui/icon.component';

interface NavItem {
  label: string;
  icon: string;
  link?: string;
  child?: boolean;
  header?: boolean;
}

// Only Home and Users exist today. The others are shown disabled so the structure matches the approved design
// without pretending they work.
const NAV: NavItem[] = [
  { label: 'Home', icon: 'home', link: '/' },
  { label: 'Chat IA', icon: 'message' },
  { label: 'Segreteria', icon: 'spark', header: true },
  { label: 'Email', icon: 'mail', child: true },
  { label: 'Calendario', icon: 'calendar', child: true },
  { label: 'Scadenze', icon: 'clock', child: true },
  { label: 'Attività', icon: 'check', child: true },
  { label: 'Commesse', icon: 'folder' },
  { label: 'Documenti', icon: 'file' },
  { label: 'Gare d’appalto', icon: 'trophy' },
  { label: 'Disegno e BIM', icon: 'cube' },
  { label: 'Immagini e Creatività', icon: 'image' },
  { label: 'Conoscenza', icon: 'book' },
];

@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent],
  template: `
    <aside class="sidebar" [class.open]="menuOpen()" aria-label="Menu dello studio">
      <div class="brand">
        <img src="logo.png" alt="AD Progetti" width="92" height="50" />
        <div><strong>AI HUB</strong><small>ARCHITETTURA · INGEGNERIA</small></div>
      </div>
      <nav aria-label="Sezioni">
        @for (item of nav; track item.label) {
          @if (item.link) {
            <a class="nav-item" [routerLink]="item.link" routerLinkActive="active"
               [routerLinkActiveOptions]="{ exact: true }" (click)="menuOpen.set(false)">
              <app-icon [name]="item.icon" [size]="18" />{{ item.label }}
            </a>
          } @else if (item.header) {
            <div class="nav-group"><app-icon [name]="item.icon" [size]="18" />{{ item.label }}</div>
          } @else {
            <span class="nav-item disabled" [class.child]="item.child" aria-disabled="true">
              <app-icon [name]="item.icon" [size]="18" />{{ item.label }}
              <small>presto</small>
            </span>
          }
        }
        @if (canManageUsers()) {
          <div class="nav-group">Amministrazione</div>
          <a class="nav-item" routerLink="/admin/users" routerLinkActive="active" (click)="menuOpen.set(false)">
            <app-icon name="users" [size]="18" />Utenti
          </a>
        }
      </nav>
    </aside>
    @if (menuOpen()) {
      <button class="overlay" type="button" aria-label="Chiudi il menu" (click)="menuOpen.set(false)"></button>
    }

    <div class="workspace">
      <header class="topbar">
        <button class="icon-only menu-btn" type="button" aria-label="Apri il menu" (click)="menuOpen.set(true)">
          <app-icon name="menu" />
        </button>
        <span class="spacer"></span>
        <div class="profile">
          <span class="avatar" aria-hidden="true">{{ initials() }}</span>
          <span class="profile-copy"><b>{{ auth.user()?.displayName }}</b><small>{{ roleLabel() }}</small></span>
        </div>
        <button class="btn" type="button" (click)="auth.logout()"><app-icon name="logout" [size]="16" />Esci</button>
      </header>
      <main id="main" tabindex="-1"><router-outlet /></main>
    </div>
  `,
  styles: `
    :host { display: block; min-height: 100vh; }
    .sidebar { width: 250px; position: fixed; inset: 0 auto 0 0; z-index: 40; overflow-y: auto;
      padding: 22px 13px 15px; color: #eaf2fd; box-shadow: 5px 0 25px rgba(15, 30, 55, .09);
      background: linear-gradient(158deg, var(--sidebar), var(--sidebar-2) 52%, var(--sidebar)); }
    .brand { display: flex; align-items: center; gap: 12px; padding: 0 7px 18px; }
    .brand img { height: 46px; width: auto; }
    .brand strong { display: block; font-size: 15px; letter-spacing: 1px; }
    .brand small { display: block; font-size: 8px; letter-spacing: 1.4px; opacity: .65; }
    nav { display: flex; flex-direction: column; gap: 2px; }
    .nav-item { display: flex; align-items: center; gap: 12px; min-height: 40px; padding: 9px 11px;
      border-radius: 8px; font-size: 12.5px; color: #d4e0ef; text-decoration: none; }
    a.nav-item:hover { background: rgba(255, 255, 255, .07); }
    .nav-item.active { background: rgba(255, 255, 255, .13); color: #fff; font-weight: 700; }
    .nav-item.disabled { opacity: .45; cursor: not-allowed; }
    .nav-item.child { padding-left: 30px; }
    .nav-item small { margin-left: auto; font-size: 9px; letter-spacing: .5px; text-transform: uppercase; }
    .nav-group { display: flex; align-items: center; gap: 12px; margin-top: 10px; padding: 9px 11px;
      font-size: 10px; font-weight: 800; letter-spacing: 1.4px; text-transform: uppercase; opacity: .7; }
    .workspace { margin-left: 250px; min-height: 100vh; }
    .topbar { height: 68px; background: #fff; display: flex; align-items: center; gap: 14px;
      padding: 0 23px; border-bottom: 1px solid var(--border); position: sticky; top: 0; z-index: 30; }
    .spacer { flex: 1; }
    .menu-btn, .overlay { display: none; }
    .profile { display: flex; align-items: center; gap: 10px; }
    .profile-copy b { display: block; font-size: 12.5px; }
    .profile-copy small { color: var(--muted); font-size: 10.5px; }
    main { padding: 22px 20px 30px; max-width: 1500px; margin: auto; }
    @media (max-width: 970px) {
      .sidebar { transform: translateX(-102%); transition: transform .2s ease; }
      .sidebar.open { transform: translateX(0); }
      .workspace { margin-left: 0; }
      .menu-btn { display: inline-grid; }
      .overlay { display: block; position: fixed; inset: 0; z-index: 35; border: 0; background: rgba(10, 20, 35, .45); }
      .profile-copy { display: none; }
      .topbar { padding: 0 14px; }
    }
    @media (prefers-reduced-motion: reduce) { .sidebar { transition: none; } }
  `,
})
export class ShellComponent {
  protected readonly auth = inject(AuthService);
  protected readonly nav = NAV;
  protected readonly menuOpen = signal(false);
  protected readonly canManageUsers = computed(() => this.auth.hasPermission('USERS_MANAGE'));
  protected readonly initials = computed(() => {
    const name = this.auth.user()?.displayName ?? '';
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || '?';
  });
  protected readonly roleLabel = computed(() =>
    (this.auth.user()?.roles ?? []).map((r) => ROLE_LABELS[r] ?? r).join(' · '),
  );
}

export const ROLE_LABELS: Record<string, string> = {
  ADMINISTRATOR: 'Amministratore',
  COLLABORATOR: 'Collaboratore',
  DL_MANAGER: 'Responsabile DL',
  TENDER_MANAGER: 'Responsabile gare',
  BIM_ADMIN: 'Amministratore BIM',
};

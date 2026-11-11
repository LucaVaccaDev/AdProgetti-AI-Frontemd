import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { PageHeaderComponent } from '../../core/ui/page-header.component';
import { UiButtonComponent, UiCardComponent, UiPillComponent } from '../../core/ui/ui';

interface AdminArea {
  title: string;
  brief: string;
  link?: string;
  permission?: string;
}

// docs/MENU_E_PAGINE.md §11. Only "Utenti e ruoli", "Modelli AI" and "Lavori" exist today; the rest is listed without pretending to work.
const AREAS: readonly AdminArea[] = [
  { title: 'Utenti e ruoli', brief: 'Creazione utenti, ruoli combinabili, autenticazione a due fattori.', link: '/admin/users', permission: 'USERS_MANAGE' },
  { title: 'Lavori', brief: 'Coda dei lavori dello studio, esiti, errori e pianificazioni (14:30 e 18:30).', link: '/admin/jobs', permission: 'SYSTEM_READ' },
  { title: 'Indice documenti', brief: 'Stato dell’indice dei PDF dell’archivio, aggiornamento e ricerca di prova.', link: '/admin/docs', permission: 'SETTINGS_MANAGE' },
  { title: 'Utenti online', brief: 'Chi è collegato, con ultimo accesso.' },
  { title: 'Caselle email', brief: 'Una per casella: connessa, ultimo controllo, messaggi acquisiti, errori.' },
  { title: 'Modelli AI', brief: 'Modelli installati, assegnazione alle funzioni, test rapido.', link: '/admin/ai-models', permission: 'SYSTEM_READ' },
  { title: 'FreeLLMAPI e quote', brief: 'Gruppi testo e immagini, riserva mensile, ripartizione per utente.' },
  { title: 'NAS e percorsi', brief: 'Cartelle ammesse in sola lettura e loro contenuto (nomi e dimensioni).', link: '/admin/nas', permission: 'SETTINGS_MANAGE' },
  { title: 'Carte intestate e modelli', brief: 'Carte intestate, modelli Word, registro Excel.' },
  { title: 'Backup', brief: 'Ultimo backup su NAS ed esterno, prove di ripristino.' },
  { title: 'Registro d’uso AI e audit', brief: 'Utilizzo dell’AI e azioni degli utenti, senza il contenuto delle chat.' },
];

@Component({
  selector: 'app-admin-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeaderComponent, RouterLink, UiButtonComponent, UiCardComponent, UiPillComponent],
  template: `
    <app-page-header category="Studio" title="Amministrazione" />
    <ul class="areas">
      @for (a of areas; track a.title) {
        <li>
          <ui-card [title]="a.title">
            <p class="muted">{{ a.brief }}</p>
            @if (a.link && canOpen(a)) {
              <a uiButton variant="primary" [routerLink]="a.link">Apri</a>
            } @else {
              <ui-pill tone="lilac">Non ancora disponibile</ui-pill>
            }
          </ui-card>
        </li>
      }
    </ul>
  `,
  styles: `
    .areas { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s2); grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); }
    li, ui-card { height: 100%; }
    p { margin: 0 0 var(--s2); font-size: 14px; color: var(--text-2); }
  `,
})
export class AdminPage {
  private readonly auth = inject(AuthService);
  protected readonly areas = AREAS;
  protected canOpen(a: AdminArea): boolean {
    return !a.permission || this.auth.hasPermission(a.permission);
  }
}

import { isDevMode } from '@angular/core';
import { Routes } from '@angular/router';
import { authGuard, guestGuard, permissionGuard } from './core/auth/auth.guard';
import type { SectionData } from './features/section/section.page';

const section = (path: string, data: SectionData, anyOf?: readonly string[]) => ({
  path,
  data,
  canActivate: anyOf ? [permissionGuard(...anyOf)] : [],
  loadComponent: () => import('./features/section/section.page').then((m) => m.SectionPage),
});

/** Routes that exist only in development (never in a production build). */
export const devRoutes = (dev: boolean = isDevMode()): Routes =>
  dev
    ? [
        { path: 'design', loadComponent: () => import('./features/design/design.page').then((m) => m.DesignPage) },
        { path: 'design/gara', loadComponent: () => import('./features/design/design-detail.page').then((m) => m.DesignDetailPage) },
      ]
    : [];

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell.component').then((m) => m.ShellComponent),
    children: [
      ...devRoutes(),
      { path: '', pathMatch: 'full', loadComponent: () => import('./features/home/home.page').then((m) => m.HomePage) },
      section(
        'segreteria',
        {
          category: 'Segreteria',
          title: 'Protocollo',
          actions: ['Registro Excel', 'Protocolla ora'],
          tabs: ['Da verificare', 'Protocollate oggi', 'Non associate', 'Escluse', 'Quarantena', 'Annullati'],
          summary: 'Le email che l’AI non ha protocollato da sola compaiono qui, con la proposta di commessa e fase da confermare.',
          release: 2,
        },
        ['PROTOCOL_READ'],
      ),
      {
        path: 'gare',
        canActivate: [permissionGuard('TENDERS_WORK', 'TENDERS_ALL')],
        children: [
          { path: '', pathMatch: 'full', loadComponent: () => import('./features/gare/gare.page').then((m) => m.GarePage) },
          {
            path: 'referenze',
            canActivate: [permissionGuard('TENDERS_ALL')],
            loadComponent: () => import('./features/gare/referenze.page').then((m) => m.ReferenzePage),
          },
          { path: ':id', loadComponent: () => import('./features/gare/gara.page').then((m) => m.GaraPage) },
        ],
      },
      section('bim', {
        category: 'BIM',
        title: 'Modellazione impianti',
        actions: ['Copia contesto commessa', 'Modellazione BIM'],
        summary: 'Stato della postazione, contesto della commessa e registro delle operazioni BIM.',
        release: 7,
      }),
      section(
        'foto',
        {
          category: 'Foto',
          title: 'Ritocco rapido',
          actions: ['Fotoinserimento', 'Carica foto'],
          summary: 'Confronto tra foto originale e anteprima ritoccata, operazioni e quota immagini del mese.',
          release: 6,
        },
        ['AI_USE'],
      ),
      section(
        'chat',
        {
          category: 'Ricerca e chat',
          title: 'Alfonzo',
          actions: ['Nuova chat'],
          tabs: ['Archivio studio · AI locale', 'Ricerca generale · online'],
          summary: 'Conversazioni personali con Alfonzo, con riferimenti numerati e fonti cliccabili.',
          release: 3,
        },
        ['AI_USE'],
      ),
      section('calendario', {
        category: 'Studio',
        title: 'Calendario',
        actions: ['Nuovo appuntamento'],
        tabs: ['Mese', 'Settimana', 'Giorno'],
        summary: 'Impegni dello studio per tipo (DL, appuntamenti, gare, amministrazione), con storico delle modifiche.',
      }),
      section('commesse', {
        category: 'Studio',
        title: 'Commesse',
        tabs: ['Attivate', 'Non attivate'],
        summary: 'Commesse rilevate dal NAS, con fase, responsabile e avanzamento.',
      }),
      {
        path: 'amministrazione',
        canActivate: [permissionGuard('USERS_MANAGE', 'SETTINGS_MANAGE', 'SYSTEM_READ', 'AI_USAGE_READ', 'INTEGRATIONS_MANAGE')],
        loadComponent: () => import('./features/admin/admin.page').then((m) => m.AdminPage),
      },
      {
        path: 'admin/users',
        canActivate: [permissionGuard('USERS_MANAGE')],
        loadComponent: () => import('./features/admin/users.page').then((m) => m.UsersPage),
      },
      {
        path: 'admin/ai-models',
        canActivate: [permissionGuard('SYSTEM_READ')],
        loadComponent: () => import('./features/admin/ai-models.page').then((m) => m.AiModelsPage),
      },
      {
        path: 'admin/docs',
        canActivate: [permissionGuard('SETTINGS_MANAGE')],
        loadComponent: () => import('./features/admin/docs.page').then((m) => m.DocsPage),
      },
      {
        path: 'admin/nas',
        canActivate: [permissionGuard('SETTINGS_MANAGE')],
        loadComponent: () => import('./features/admin/nas.page').then((m) => m.NasPage),
      },
      {
        path: 'admin/auto-rules',
        canActivate: [permissionGuard('SETTINGS_MANAGE')],
        loadComponent: () => import('./features/admin/auto-rules.page').then((m) => m.AutoRulesPage),
      },
      {
        path: 'admin/jobs',
        canActivate: [permissionGuard('SYSTEM_READ')],
        loadComponent: () => import('./features/admin/jobs.page').then((m) => m.JobsPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];

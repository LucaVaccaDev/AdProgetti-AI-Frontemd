/** Side menu structure, docs/MENU_E_PAGINE.md §2. A null `anyOf` means every signed-in user sees the entry. */
export interface NavEntry {
  label: string;
  link: string;
  icon?: string;
  anyOf: readonly string[] | null;
}

export const ASSISTANTS_NAV: readonly NavEntry[] = [
  { label: 'Panoramica', link: '/', icon: 'dashboard', anyOf: null },
  { label: 'Segreteria', link: '/segreteria', icon: 'mail', anyOf: ['PROTOCOL_READ'] },
  { label: 'Gare', link: '/gare', icon: 'file', anyOf: ['TENDERS_WORK', 'TENDERS_ALL'] },
  { label: 'BIM', link: '/bim', icon: 'cube', anyOf: null },
  { label: 'Foto', link: '/foto', icon: 'camera', anyOf: ['AI_USE'] },
  { label: 'Ricerca e chat', link: '/chat', icon: 'search', anyOf: ['AI_USE'] },
];

export const STUDIO_NAV: readonly NavEntry[] = [
  { label: 'Calendario', link: '/calendario', icon: 'calendar', anyOf: null },
  { label: 'Commesse', link: '/commesse', icon: 'folder', anyOf: null },
  {
    label: 'Amministrazione',
    link: '/amministrazione',
    icon: 'briefcase',
    anyOf: ['USERS_MANAGE', 'SETTINGS_MANAGE', 'SYSTEM_READ', 'AI_USAGE_READ', 'INTEGRATIONS_MANAGE'],
  },
];

export const ROLE_LABELS: Record<string, string> = {
  ADMINISTRATOR: 'Amministratore',
  COLLABORATOR: 'Collaboratore',
  DL_MANAGER: 'Responsabile DL',
  TENDER_MANAGER: 'Responsabile gare',
  BIM_ADMIN: 'Amministratore BIM',
};

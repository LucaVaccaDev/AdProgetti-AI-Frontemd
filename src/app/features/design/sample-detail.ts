import { TenderDetail } from '../../core/ui/tender.models';

/** Invented tender sheet, only to look at the layout of screen 10. Never shown outside development. */
export const SAMPLE_DETAIL: TenderDetail = {
  id: 'sample', typeLabel: 'OEPV', integrated: false, category: 'COMPATIBLE',
  title: 'Esempio · PFTE e DL riqualificazione scuola media', entity: 'Ente di prova', amount: 184300, deadline: '2026-11-28', workIds: ['E.08', 'IA.02'],
  feasibility: { percent: 68, rtpRequired: true }, rtpRequirement: 'IA.02', historicalProbability: 'ALTA',
  cig: 'XXXXXXXXXX', deadlineTime: '12:00', scoreSplit: { technical: 80, economic: 20 }, analyzedDocuments: 38,
  criticalities: [
    { id: 'c1', level: 'ALTA', title: 'Esempio · corrispettivo sottostimato', text: 'Testo di prova per vedere la riga di una criticità alta.', source: 'Disciplinare art. 3, pag. 6', action: 'QUESITO' },
    { id: 'c2', level: 'ALTA', title: 'Esempio · contraddizione sui tempi', text: 'Il bando indica 60 giorni, il capitolato 45 giorni (dati di prova).', source: 'Bando pag. 3 · Capitolato art. 8', action: 'QUESITO' },
    { id: 'c3', level: 'MEDIA', title: 'Esempio · computo incompleto', text: 'Testo di prova per una criticità media.', source: 'Computo pag. 14', action: 'SPUNTO' },
    { id: 'c4', level: 'BASSA', title: 'Esempio · riferimento superato', text: 'Testo di prova per una criticità bassa.', source: 'Capitolato art. 15', action: 'SPUNTO' },
  ],
  missingDocuments: [{ id: 'd1', title: 'Esempio · manca la relazione geologica', text: 'Il documento è sulla piattaforma con accesso riservato: caricalo a mano per completare l’analisi.' }],
  requirements: [
    { id: 'r1', status: 'OK', title: 'Servizi ID opera E.08 · ultimi 10 anni', required: 2100000, available: 12455307 },
    { id: 'r2', status: 'OK', title: 'Fatturato globale · ultimi 3 esercizi', required: 368600, available: 1120000 },
    { id: 'r3', status: 'MISSING', title: 'ID opera IA.02 · servizi di punta', required: 420000, available: 318000 },
    { id: 'r4', status: 'TO_VERIFY', title: 'Abilitazione CSE · aggiornamento 40 ore', note: 'Professionista di prova: aggiornamento scade il 15/01/2027' },
  ],
  score: {
    total: 74.2,
    technical: { score: 58.4, max: 80, hint: 'Metodologia DL debole: aggiungere piano controlli (dato di prova)' },
    economic: { score: 15.8, max: 20, discountPct: 22, balancePct: 24 },
    anomaly: { fromDiscountPct: 31, article: 'art. 110' },
  },
};

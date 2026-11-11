import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PageHeaderComponent } from '../../core/ui/page-header.component';
import { Tender, UiCardComponent, UiTenderCardComponent } from '../../core/ui/ui';

const base = { integrated: false, category: 'COMPATIBLE' as const, amount: 184300, deadline: '2026-11-28', workIds: ['E.08', 'IA.02'], historicalProbability: 'ALTA' as const };

/** Invented tenders, only to look at the feasibility states. Never shown outside development. */
const SAMPLES: readonly Tender[] = [
  { ...base, id: 's1', typeLabel: 'OEPV', title: 'Esempio · verde, 92%', entity: 'Ente di prova A', feasibility: { percent: 92 } },
  { ...base, id: 's2', typeLabel: 'Tempo stretto · 6 gg', title: 'Esempio · verde al limite, 75%', entity: 'Ente di prova B', feasibility: { percent: 75 }, historicalProbability: 'MEDIA' },
  { ...base, id: 's3', typeLabel: 'Prezzo più basso', title: 'Esempio · giallo, 74%', entity: 'Ente di prova C', feasibility: { percent: 74 }, historicalProbability: 'BASSA', category: 'TO_VERIFY' },
  { ...base, id: 's4', typeLabel: 'OEPV', title: 'Esempio · rosso con RTP, 98%', entity: 'Ente di prova D', feasibility: { percent: 98, rtpRequired: true }, rtpRequirement: 'IA.02', historicalProbability: 'DATI_INSUFFICIENTI' },
  { ...base, id: 's5', typeLabel: 'Appalto integrato', integrated: true, title: 'Esempio · segnalata', entity: 'Segnalata da impresa di prova', amount: 1200000, feasibility: { percent: null, reported: true }, historicalProbability: null },
  { ...base, id: 's6', typeLabel: 'OEPV', title: 'Esempio · analisi incompleta, senza valore', entity: 'Ente di prova E', amount: null, feasibility: { percent: null }, category: 'TO_VERIFY', historicalProbability: null },
];

/** Development-only page to see the UI states with sample data (`/design`, not routed in production builds). */
@Component({
  selector: 'app-design-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeaderComponent, RouterLink, UiCardComponent, UiTenderCardComponent],
  template: `
    <app-page-header category="Sviluppo" title="Prova della grafica" subtitle="Dati di prova, non reali" />
    <ui-card title="Dati di prova, non reali">
      <p class="note">Gare inventate per vedere gli stati dell’indicatore di fattibilità (Allegato F.2). Questa pagina esiste solo in sviluppo. <a routerLink="/design/gara">Vedi anche la scheda gara di prova</a>.</p>
    </ui-card>
    <div class="grid">
      @for (t of samples; track t.id) {
        <ui-tender-card [tender]="t" />
      }
    </div>
  `,
  styles: `
    .note { margin: 0; font-size: 14px; color: var(--text-2); }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: var(--s2); margin-top: var(--s2); }
  `,
})
export class DesignPage {
  protected readonly samples = SAMPLES;
}

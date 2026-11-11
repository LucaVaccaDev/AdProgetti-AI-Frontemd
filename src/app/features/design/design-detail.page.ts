import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PageHeaderComponent } from '../../core/ui/page-header.component';
import { UiCardComponent } from '../../core/ui/ui';
import { TenderDetailViewComponent } from '../gare/tender-detail.view';
import { SAMPLE_DETAIL } from './sample-detail';

/** Development-only page: the tender sheet with invented data (`/design/gara`). */
@Component({
  selector: 'app-design-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeaderComponent, TenderDetailViewComponent, UiCardComponent],
  template: `
    <app-page-header title="Scheda gara" subtitle="Dati di prova, non reali" />
    <ui-card title="Dati di prova, non reali"><p class="note">Scheda gara inventata per vedere la schermata 10. Esiste solo in sviluppo.</p></ui-card>
    <div class="gap"><app-tender-detail-view [detail]="detail" /></div>
  `,
  styles: `
    .note { margin: 0; font-size: 14px; color: var(--text-2); }
    .gap { margin-top: var(--s2); }
  `,
})
export class DesignDetailPage {
  protected readonly detail = SAMPLE_DETAIL;
}

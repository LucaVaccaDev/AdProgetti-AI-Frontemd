import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { TendersStore } from '../../core/tenders/tenders.store';
import { PageHeaderComponent } from '../../core/ui/page-header.component';
import { UiButtonComponent, UiCardComponent } from '../../core/ui/ui';
import { TenderDetailViewComponent } from './tender-detail.view';

/**
 * Tender sheet page (`/gare/:id`). The detail comes from `TendersStore`, which the tender module will fill; until then
 * every id is "not available" and no figure is shown (capitolato sez. 39).
 */
@Component({
  selector: 'app-gara-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeaderComponent, RouterLink, TenderDetailViewComponent, UiButtonComponent, UiCardComponent],
  template: `
    <app-page-header title="Scheda gara" [subtitle]="crumb()" />
    @if (detail(); as d) {
      <app-tender-detail-view [detail]="d" />
    } @else {
      <ui-card title="Gara non disponibile">
        <p class="empty">Questa gara non è tra i dati disponibili: il monitoraggio delle gare non è ancora attivo oppure la gara non esiste.</p>
        <a uiButton variant="secondary" routerLink="/gare">Torna alle gare</a>
      </ui-card>
    }
  `,
})
export class GaraPage {
  private readonly store = inject(TendersStore);
  private readonly id = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('id') ?? '')), { initialValue: '' });
  protected readonly detail = computed(() => this.store.details()[this.id()] ?? null);
  protected readonly crumb = computed(() => (this.detail() ? `Gare › ${this.detail()!.entity}` : 'Gare'));
}

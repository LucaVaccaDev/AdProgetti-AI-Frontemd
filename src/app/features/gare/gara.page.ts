import { ChangeDetectionStrategy, Component, computed, inject, OnInit } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { TenderFiles } from '../../core/tenders/tender-files';
import { TendersService } from '../../core/tenders/tenders.service';
import { TendersStore } from '../../core/tenders/tenders.store';
import { PageHeaderComponent } from '../../core/ui/page-header.component';
import { UiButtonComponent, UiCardComponent } from '../../core/ui/ui';
import { TenderDetailViewComponent } from './tender-detail.view';
import { TenderSheetComponent } from './tender-sheet.view';

/**
 * Tender sheet page (`/gare/:id`). A full analysed sheet (`TendersStore.details`) is shown when there is one; otherwise the
 * sheet is built from what the Hub projects for the tender, and what is not known is said so (capitolato sez. 39).
 */
@Component({
  selector: 'app-gara-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [TenderFiles],
  imports: [PageHeaderComponent, RouterLink, TenderDetailViewComponent, TenderSheetComponent, UiButtonComponent, UiCardComponent],
  template: `
    <app-page-header title="Scheda gara" [subtitle]="crumb()" />
    @if (files.busy()) {
      <p class="msg" role="status">Apertura del documento in corso…</p>
    }
    @if (files.upload(); as u) {
      <p class="msg" role="status">Caricamento di {{ u.name }}: {{ u.percent }}%</p>
    }
    @if (files.done()) {
      <p class="msg" role="status">{{ files.done() }}</p>
    }
    @if (files.error()) {
      <p class="msg" role="alert">{{ files.error() }}</p>
    }
    @if (detail(); as d) {
      <app-tender-detail-view [detail]="d" />
    } @else if (tender(); as t) {
      <app-tender-sheet [tender]="t" (view)="files.view($event)" (download)="files.download($event)" (upload)="files.choose($event)" (review)="files.review($event)" />
    } @else {
      <ui-card title="Gara non disponibile">
        <p class="empty">Questa gara non è tra quelle monitorate: potrebbe essere scaduta o rimossa dall’elenco.</p>
        <a uiButton variant="secondary" routerLink="/gare">Torna alle gare</a>
      </ui-card>
    }
  `,
  styles: `
    .msg { margin: 0 0 var(--s2); font-size: 14px; }
  `,
})
export class GaraPage implements OnInit {
  private readonly store = inject(TendersStore);
  private readonly service = inject(TendersService);
  protected readonly files = inject(TenderFiles);
  private readonly id = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('id') ?? '')), { initialValue: '' });
  protected readonly detail = computed(() => this.store.details()[this.id()] ?? null);
  protected readonly tender = computed(() => this.store.tenders().find((t) => t.id === this.id()) ?? null);
  protected readonly crumb = computed(() => {
    const entity = this.detail()?.entity ?? this.tender()?.entity;
    return entity ? `Gare › ${entity}` : 'Gare';
  });

  ngOnInit(): void {
    // Opened from a link or after a reload, the list is not there yet.
    if (!this.store.available()) this.service.load().subscribe();
  }
}

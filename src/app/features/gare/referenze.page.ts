import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  ISSUE_LABELS,
  Reference,
  ReferenceCounts,
  ReferenceDecision,
  ReferenceStatus,
  ReferencesService,
  ReferencesSummary,
} from '../../core/references/references.service';
import { PageHeaderComponent } from '../../core/ui/page-header.component';
import { StudioProfileView } from './studio-profile.view';

const PAGE = 25;

const STATUS_LABELS: Readonly<Record<ReferenceStatus, string>> = {
  DA_APPROVARE: 'Da approvare',
  DA_VERIFICARE: 'Da verificare',
  APPROVATA: 'Approvata',
  SCARTATA: 'Scartata',
};

const eur = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });

/**
 * Archive of the studio's references (docs capitolato cap. 19): imported from the studio's Excel, shown here to be
 * approved or discarded by the tender manager. Only approved references can be used in official declarations.
 * Texts come from the Edge and are shown as plain text.
 */
@Component({
  selector: 'app-referenze-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeaderComponent, RouterLink, StudioProfileView],
  template: `
    <app-page-header title="Referenze dello studio" subtitle="Servizi svolti, fatturato e personale usati per valutare le gare">
      <a class="btn" routerLink="/gare">Torna alle gare</a>
    </app-page-header>

    <div class="filters" role="group" aria-label="Sezioni delle referenze">
      @for (t of tabs; track t.id) {
        <button type="button" class="chip" [class.on]="t.id === tab()" [attr.aria-pressed]="t.id === tab()" (click)="tab.set(t.id)">{{ t.label }}</button>
      }
    </div>

    @if (tab() === 'turnover') {
      <app-studio-profile section="turnover" />
    } @else if (tab() === 'staff') {
      <app-studio-profile section="staff" />
    } @else {
    <p class="muted">
      Gli importi sono quelli dei certificati, già riparametrati alla quota. I dati restano sul Mac dello studio e qui
      si vedono solo per pochi minuti. Una referenza con dati non leggibili si corregge nell’Excel e si reimporta.
    </p>

    @if (error()) {
      <p class="form-error" role="alert">{{ error() }}</p>
    }

    <section class="card summary" aria-label="Importi per ID opera">
      <h2>Importi delle referenze approvate</h2>
      @if (summary(); as sm) {
        <p class="muted">Servizi conclusi negli ultimi 3, 5 e 10 anni al {{ date(sm.asOf) }}. Contano solo le referenze approvate.</p>
        @if (sm.approvedWithoutEndDate > 0) {
          <p class="form-error" role="alert">{{ sm.approvedWithoutEndDate }} referenze approvate senza data di fine non sono contate.</p>
        }
        <div class="windows">
          @for (w of sm.windows; track w.years) {
            <div class="window">
              <h3>{{ w.years }} anni</h3>
              <div class="total">{{ money(w.total) }}</div>
              <div class="muted">{{ w.services }} {{ w.services === 1 ? 'servizio' : 'servizi' }}</div>
              @if (w.rows.length === 0) {
                <p class="muted">Nessuna referenza approvata in questo periodo.</p>
              } @else {
                <table>
                  <caption class="sr-only">Importi per ID opera negli ultimi {{ w.years }} anni</caption>
                  <tbody>
                    @for (row of w.rows; track row.workId) {
                      <tr><th scope="row">{{ row.workId }}</th><td>{{ money(row.amount) }}</td></tr>
                    }
                  </tbody>
                </table>
              }
            </div>
          }
        </div>
      } @else if (summaryError()) {
        <p class="form-error" role="alert">{{ summaryError() }}</p>
      } @else {
        <p class="muted">Caricamento…</p>
      }
    </section>

    <div class="filters" role="group" aria-label="Filtro referenze">
      @for (f of filters(); track f.id) {
        <button type="button" class="chip" [class.on]="f.id === status()" (click)="select(f.id)">{{ f.label }} · {{ f.count }}</button>
      }
    </div>

    @if (loading()) {
      <p class="muted" role="status">Caricamento…</p>
    } @else if (items().length === 0 && !error()) {
      <p class="empty">Nessuna referenza in questo elenco. L’importazione dell’Excel si avvia dalla pagina Lavori.</p>
    }

    <ul class="list">
      @for (r of items(); track r.id) {
        <li class="card" [attr.data-status]="r.status">
          <div class="head">
            <strong class="obj">{{ r.object || 'Oggetto non indicato' }}</strong>
            <span class="pill" [attr.data-status]="r.status">{{ statusLabel(r.status) }}</span>
          </div>
          <div class="meta">
            {{ r.client || 'Committente non indicato' }} · {{ r.place || 'luogo non indicato' }} ·
            {{ r.periodText || 'periodo non indicato' }}
            @if (r.cig) { · CIG {{ r.cig }} }
          </div>
          <div class="amounts">
            <span class="total">{{ money(r.totalAmount) }}</span>
            @for (a of r.amounts; track a.workId) {
              <span class="tag">{{ a.workId }} {{ money(a.amount) }}</span>
            }
            @if (r.sharePercent !== null) {
              <span class="muted">quota {{ r.sharePercent }}%</span>
            }
          </div>
          @if (r.issues.length) {
            <ul class="issues">
              @for (i of r.issues; track i) {
                <li>{{ issueLabel(i) }}</li>
              }
            </ul>
          }
          <div class="actions">
            @if (r.status === 'DA_APPROVARE') {
              <button type="button" class="btn btn-primary" [disabled]="busy() === r.id" (click)="decide(r, 'APPROVATA')">Approva</button>
              <button type="button" class="btn" [disabled]="busy() === r.id" (click)="decide(r, 'SCARTATA')">Scarta</button>
            } @else if (r.status === 'APPROVATA' || r.status === 'SCARTATA') {
              <button type="button" class="btn" [disabled]="busy() === r.id" (click)="decide(r, 'DA_APPROVARE')">Riapri</button>
            } @else {
              <button type="button" class="btn" [disabled]="busy() === r.id" (click)="decide(r, 'SCARTATA')">Scarta</button>
            }
          </div>
        </li>
      }
    </ul>

    @if (hasMore()) {
      <button type="button" class="btn" [disabled]="loading()" (click)="more()">Mostra altre ({{ total() - items().length }})</button>
    }
    }
  `,
  styles: `
    .summary { margin: var(--s2) 0; padding: var(--s2); }
    .summary h2 { font-size: 17px; margin: 0 0 var(--s1); }
    .windows { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: var(--s2); }
    .window h3 { margin: 0; font-size: 14px; color: var(--muted, inherit); }
    .window table { width: 100%; margin-top: 6px; border-collapse: collapse; font-variant-numeric: tabular-nums; }
    .window th { text-align: left; font-weight: 600; }
    .window td { text-align: right; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    .filters { display: flex; flex-wrap: wrap; gap: var(--s1); margin: var(--s2) 0; }
    .chip { border: 1px solid var(--border, #ccc); border-radius: 999px; padding: 6px 14px; background: transparent; cursor: pointer; }
    .chip.on { background: var(--primary, #2563eb); color: #fff; border-color: transparent; }
    .list { list-style: none; margin: 0 0 var(--s2); padding: 0; display: grid; gap: var(--s2); }
    .card { padding: var(--s2); }
    .head { display: flex; justify-content: space-between; gap: var(--s2); align-items: baseline; }
    .obj { overflow-wrap: anywhere; }
    .meta { color: var(--muted, inherit); margin: 4px 0; overflow-wrap: anywhere; }
    .amounts { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: baseline; }
    .total { font-weight: 700; font-variant-numeric: tabular-nums; }
    .tag { font-size: 13px; padding: 2px 8px; border-radius: 6px; background: rgba(127, 127, 127, 0.15); font-variant-numeric: tabular-nums; }
    .pill { font-size: 13px; padding: 2px 10px; border-radius: 999px; white-space: nowrap; background: rgba(127, 127, 127, 0.15); }
    .pill[data-status='APPROVATA'] { background: rgba(34, 160, 80, 0.18); }
    .pill[data-status='DA_VERIFICARE'] { background: rgba(230, 170, 20, 0.25); }
    .issues { margin: 6px 0 0; padding-left: 18px; color: var(--warning, #92600a); }
    .actions { display: flex; gap: var(--s1); margin-top: var(--s1); }
  `,
})
export class ReferenzePage implements OnInit {
  private readonly service = inject(ReferencesService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly tabs = [
    { id: 'services' as const, label: 'Servizi' },
    { id: 'turnover' as const, label: 'Fatturato' },
    { id: 'staff' as const, label: 'Personale' },
  ];
  protected readonly tab = signal<'services' | 'turnover' | 'staff'>('services');
  protected readonly status = signal<ReferenceStatus | null>(null);
  protected readonly items = signal<Reference[]>([]);
  protected readonly counts = signal<ReferenceCounts | null>(null);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly busy = signal<number | null>(null);
  protected readonly error = signal('');
  protected readonly summary = signal<ReferencesSummary | null>(null);
  protected readonly summaryError = signal('');

  protected readonly hasMore = computed(() => this.items().length < this.total());
  protected readonly filters = computed(() => {
    const c = this.counts();
    const all = c ? c.daApprovare + c.daVerificare + c.approvata + c.scartata : 0;
    return [
      { id: null as ReferenceStatus | null, label: 'Tutte', count: all },
      { id: 'DA_APPROVARE' as ReferenceStatus | null, label: 'Da approvare', count: c?.daApprovare ?? 0 },
      { id: 'DA_VERIFICARE' as ReferenceStatus | null, label: 'Da verificare', count: c?.daVerificare ?? 0 },
      { id: 'APPROVATA' as ReferenceStatus | null, label: 'Approvate', count: c?.approvata ?? 0 },
      { id: 'SCARTATA' as ReferenceStatus | null, label: 'Scartate', count: c?.scartata ?? 0 },
    ];
  });

  ngOnInit(): void {
    this.load(false);
    this.loadSummary();
  }

  protected date(iso: string): string {
    return new Date(iso + 'T00:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  private loadSummary(): void {
    this.service
      .summary()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (r) => {
          this.summary.set(r);
          this.summaryError.set('');
        },
        error: (e: unknown) => this.summaryError.set(e instanceof Error && e.message ? e.message : 'Impossibile leggere gli importi.'),
      });
  }

  protected statusLabel(s: ReferenceStatus): string {
    return STATUS_LABELS[s];
  }

  protected issueLabel(code: string): string {
    return ISSUE_LABELS[code] ?? 'Dato da controllare';
  }

  protected money(v: number): string {
    return eur.format(v);
  }

  protected select(s: ReferenceStatus | null): void {
    this.status.set(s);
    this.load(false);
  }

  protected more(): void {
    this.load(true);
  }

  private load(append: boolean): void {
    this.loading.set(true);
    this.error.set('');
    this.service
      .list(this.status(), append ? this.items().length : 0, PAGE)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (r) => {
          this.items.update((cur) => (append ? [...cur, ...r.items] : r.items));
          this.counts.set(r.counts);
          this.total.set(r.total);
          this.loading.set(false);
        },
        error: (e: unknown) => {
          this.loading.set(false);
          this.error.set(e instanceof Error && e.message ? e.message : 'Impossibile leggere le referenze.');
        },
      });
  }

  protected decide(r: Reference, decision: ReferenceDecision): void {
    this.busy.set(r.id);
    this.error.set('');
    this.service
      .decide(r.id, decision)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.busy.set(null);
          this.load(false); // the lists and the counters come from the Edge, not from a guess
          this.loadSummary();
        },
        error: (e: unknown) => {
          this.busy.set(null);
          this.error.set(e instanceof Error && e.message ? e.message : 'Decisione non riuscita.');
        },
      });
  }
}

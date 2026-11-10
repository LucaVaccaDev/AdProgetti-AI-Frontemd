import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Subscription, switchMap, takeWhile, timer } from 'rxjs';
import { PageHeaderComponent } from '../../core/ui/page-header.component';
import { DocsSearchResult, DocsStats, SystemService, describeFailure } from '../../core/system/system.service';

const RUN_LABELS: Readonly<Record<string, string>> = {
  RUNNING: 'In corso',
  COMPLETED: 'Completata',
  PARTIAL: 'Parziale (limite di file raggiunto: riavvia per continuare)',
  CANCELLED: 'Annullata',
  FAILED: 'Non riuscita',
};

/**
 * State of the document index and a trial search. The excerpts come from the Edge for this request only: the Hub
 * erases them after a few minutes. Names and excerpts are shown as text, never as HTML. Nothing is stored here.
 */
@Component({
  selector: 'app-docs-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeaderComponent, FormsModule],
  template: `
    <app-page-header category="Amministrazione" title="Indice documenti (prova)">
      <button class="btn" type="button" [disabled]="busy() || indexing()" (click)="startIndexing()">Aggiorna indice</button>
    </app-page-header>

    <p class="muted">Indice dei PDF dell’archivio, calcolato sul Mac dello studio. Gli estratti dei risultati restano sul server solo per 2 minuti.</p>

    @if (message()) {
      <p [class]="messageOk() ? 'muted' : 'form-error'" role="status">{{ message() }}</p>
    }

    <section class="card" aria-label="Stato dell’indice">
      <h2>Stato dell’indice</h2>
      @if (stats(); as st) {
        <dl class="stats">
          <div><dt>Documenti</dt><dd>{{ st.documents }}</dd></div>
          <div><dt>Con testo</dt><dd>{{ st.indexed }}</dd></div>
          <div><dt>Senza testo (scansioni)</dt><dd>{{ st.noText }}</dd></div>
          <div><dt>Non leggibili</dt><dd>{{ st.failed }}</dd></div>
          <div><dt>Troppo grandi</dt><dd>{{ st.tooLarge }}</dd></div>
          <div><dt>Duplicati</dt><dd>{{ st.duplicates }}</dd></div>
          <div><dt>Passaggi</dt><dd>{{ st.chunks }}</dd></div>
        </dl>
        <p class="muted">Ultima esecuzione: {{ lastRun() }}</p>
      } @else if (statsError()) {
        <p class="form-error" role="alert">{{ statsError() }}</p>
      } @else {
        <p class="muted">Caricamento…</p>
      }
    </section>

    <section class="card" aria-label="Ricerca">
      <h2>Ricerca di prova</h2>
      <form class="search" (ngSubmit)="search()">
        <input type="search" name="q" [(ngModel)]="query" maxlength="300" placeholder="Domanda o parole chiave" aria-label="Cerca nei documenti" />
        <button class="btn btn-primary" type="submit" [disabled]="busy() || !query.trim()">Cerca</button>
      </form>
      @if (searching()) {
        <p class="muted" role="status">Ricerca in corso…</p>
      } @else if (result(); as r) {
        @if (!r.semantic) {
          <p class="muted">Ricerca per sole parole: il modello di ricerca per significato non era disponibile.</p>
        }
        @if (r.hits.length === 0) {
          <p class="empty">Nessun risultato.</p>
        } @else {
          <ol class="hits">
            @for (h of r.hits; track h.path) {
              <li>
                <div class="path">{{ h.path }}</div>
                <div class="muted">
                  {{ h.pageFrom === h.pageTo ? 'Pagina ' + h.pageFrom : 'Pagine ' + h.pageFrom + '–' + h.pageTo }}
                  @if (r.semantic) { · Pertinenza {{ percent(h.score) }} }
                </div>
                <p class="snippet">{{ h.snippet }}</p>
              </li>
            }
          </ol>
        }
      }
    </section>
  `,
  styles: `
    h2 { font-size: 17px; margin-bottom: var(--s1); }
    section { margin-bottom: var(--s2); }
    .stats { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: var(--s2); margin: 0 0 var(--s1); }
    .stats dt { color: var(--muted, inherit); font-size: 13px; }
    .stats dd { margin: 0; font-size: 22px; font-variant-numeric: tabular-nums; }
    .search { display: flex; gap: var(--s1); margin-bottom: var(--s2); }
    .search input { flex: 1; min-width: 0; }
    .hits { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s2); }
    .path { font-weight: 600; overflow-wrap: anywhere; }
    .snippet { margin: 4px 0 0; overflow-wrap: anywhere; }
  `,
})
export class DocsPage implements OnInit {
  private readonly system = inject(SystemService);
  private readonly destroyRef = inject(DestroyRef);

  protected query = '';
  protected readonly stats = signal<DocsStats | null>(null);
  protected readonly statsError = signal('');
  protected readonly result = signal<DocsSearchResult | null>(null);
  protected readonly searching = signal(false);
  protected readonly busy = signal(false);
  protected readonly indexing = signal(false);
  protected readonly message = signal('');
  protected readonly messageOk = signal(true);
  private watch: Subscription | null = null;

  protected readonly lastRun = computed(() => {
    const st = this.stats();
    if (!st?.lastRunAt) {
      return 'mai eseguita';
    }
    const status = st.lastRunStatus ? (RUN_LABELS[st.lastRunStatus] ?? st.lastRunStatus) : '';
    return `${new Date(st.lastRunAt).toLocaleString('it-IT')}${status ? ' — ' + status : ''}`;
  });

  ngOnInit(): void {
    this.loadStats();
  }

  protected percent(score: number): string {
    return `${Math.round(score * 100)}%`;
  }

  protected search(): void {
    const q = this.query.trim();
    if (!q) {
      return;
    }
    this.searching.set(true);
    this.message.set('');
    this.system.docsSearch(q, 10).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (id) =>
        this.system.await<DocsSearchResult>(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: (c) => {
            this.searching.set(false);
            if (c.status === 'SUCCEEDED' && c.result) {
              this.result.set(c.result);
              this.stats.set(c.result.stats);
            } else {
              this.result.set(null);
              this.say(describeFailure(c), false);
            }
          },
          error: () => this.failSearch(),
        }),
      error: () => this.failSearch(),
    });
  }

  protected startIndexing(): void {
    this.busy.set(true);
    this.message.set('');
    this.system.runJob('INDEX_NAS').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (id) =>
        this.system.await(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: (c) => {
            this.busy.set(false);
            if (c.status === 'SUCCEEDED') {
              this.say('Indicizzazione avviata: può richiedere del tempo, i numeri si aggiornano da soli.', true);
              this.watchJob();
            } else {
              this.say(describeFailure(c), false);
            }
          },
          error: () => { this.busy.set(false); this.say('Impossibile leggere l’esito.', false); },
        }),
      error: () => { this.busy.set(false); this.say('Operazione non consentita o non disponibile.', false); },
    });
  }

  /** Looks at the jobs list every few seconds until the newest indexing job is over, then reloads the numbers. */
  private watchJob(): void {
    this.watch?.unsubscribe();
    this.indexing.set(true);
    this.watch = timer(0, 5000)
      .pipe(
        switchMap(() => this.system.jobs()),
        takeWhile((r) => {
          const job = r.data?.recent.find((j) => j.type === 'INDEX_NAS');
          return !job || job.status === 'QUEUED' || job.status === 'RUNNING';
        }, true),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (r) => {
          const job = r.data?.recent.find((j) => j.type === 'INDEX_NAS');
          if (job && job.status !== 'QUEUED' && job.status !== 'RUNNING') {
            this.indexing.set(false);
            this.loadStats();
          }
        },
        error: () => this.indexing.set(false),
      });
  }

  private loadStats(): void {
    this.system.docsSearch('', 1).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (id) =>
        this.system.await<DocsSearchResult>(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: (c) => {
            if (c.status === 'SUCCEEDED' && c.result) {
              this.stats.set(c.result.stats);
              this.statsError.set('');
            } else {
              this.statsError.set(describeFailure(c));
            }
          },
          error: () => this.statsError.set('Impossibile leggere lo stato dell’indice.'),
        }),
      error: () => this.statsError.set('Impossibile leggere lo stato dell’indice.'),
    });
  }

  private failSearch(): void {
    this.searching.set(false);
    this.say('Ricerca non riuscita.', false);
  }

  private say(text: string, ok: boolean): void {
    this.message.set(text);
    this.messageOk.set(ok);
  }
}

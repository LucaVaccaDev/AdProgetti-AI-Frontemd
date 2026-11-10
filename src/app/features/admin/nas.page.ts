import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PageHeaderComponent } from '../../core/ui/page-header.component';
import { NasListResult, SystemService, describeNasFailure } from '../../core/system/system.service';
import { formatSize } from './ai-models.page';

const PAGE_SIZE = 100;

interface Crumb {
  label: string;
  path: string;
}

/**
 * Read-only browser of the NAS folders the Edge may read for indexing. Names and metadata only: no
 * download, no preview. Names are shown as text (never as HTML). Nothing here is stored by the browser.
 */
@Component({
  selector: 'app-nas-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeaderComponent],
  template: `
    <app-page-header category="Amministrazione" title="Esplora NAS (sola lettura)">
      <button class="btn" type="button" [disabled]="loading()" (click)="load()">Aggiorna</button>
    </app-page-header>

    <p class="muted">Cartelle che l’Edge può leggere per l’indicizzazione. Si vedono solo nomi, dimensioni e date: i file non si aprono né si scaricano.</p>

    <nav class="crumbs" aria-label="Percorso">
      @for (c of crumbs(); track c.path; let last = $last) {
        @if (last) {
          <strong aria-current="page">{{ c.label }}</strong>
        } @else {
          <button class="link" type="button" (click)="open(c.path)">{{ c.label }}</button><span aria-hidden="true"> / </span>
        }
      }
    </nav>

    @if (error()) {
      <p class="form-error" role="alert">{{ error() }}</p>
    }

    @if (loading()) {
      <p class="muted" role="status">Caricamento…</p>
    } @else if (result(); as r) {
      <section class="card table-wrap" aria-label="Contenuto della cartella">
        @if (r.entries.length === 0) {
          <p class="empty">{{ r.total === 0 ? 'Cartella vuota.' : 'Nessun elemento in questa pagina.' }}</p>
        } @else {
          <table>
            <thead><tr><th>Nome</th><th>Tipo</th><th>Dimensione</th><th>Modificato</th></tr></thead>
            <tbody>
              @for (e of r.entries; track e.name) {
                <tr>
                  <td>
                    @if (e.directory) {
                      <button class="link" type="button" (click)="open(child(e.name))">{{ e.name }}</button>
                    } @else {
                      {{ e.name }}
                    }
                  </td>
                  <td><span class="tag">{{ e.directory ? 'Cartella' : 'File' }}</span></td>
                  <td>{{ e.directory ? '–' : size(e.size) }}</td>
                  <td>{{ modified(e.modifiedAt) }}</td>
                </tr>
              }
            </tbody>
          </table>
          <div class="pager">
            <span class="muted">{{ from() }}–{{ to() }} di {{ r.total }}</span>
            <button class="btn" type="button" [disabled]="offset() === 0" (click)="page(-1)">Precedenti</button>
            <button class="btn" type="button" [disabled]="!r.truncated" (click)="page(1)">Successivi</button>
          </div>
        }
      </section>
    }
  `,
  styles: `
    .crumbs { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; margin: var(--s1) 0 var(--s2); }
    .link { background: none; border: 0; padding: 0; font: inherit; color: var(--accent, inherit); text-decoration: underline; cursor: pointer; text-align: left; }
    .pager { display: flex; gap: var(--s1); align-items: center; margin-top: var(--s2); }
    .pager .muted { margin-right: auto; }
    td { overflow-wrap: anywhere; }
  `,
})
export class NasPage implements OnInit {
  private readonly system = inject(SystemService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly path = signal('');
  protected readonly offset = signal(0);
  protected readonly result = signal<NasListResult | null>(null);
  protected readonly roots = signal<string[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  private seq = 0;

  protected readonly size = formatSize;
  protected readonly from = computed(() => (this.result()?.entries.length ? this.offset() + 1 : 0));
  protected readonly to = computed(() => this.offset() + (this.result()?.entries.length ?? 0));

  /** "Radici" › the allowed root that contains the path › each folder below it. */
  protected readonly crumbs = computed<Crumb[]>(() => {
    const path = this.path();
    const out: Crumb[] = [{ label: 'Radici', path: '' }];
    if (!path) {
      return out;
    }
    const root = this.roots().find((r) => path === r || path.startsWith(r + '/')) ?? path.split('/').slice(0, 2).join('/');
    out.push({ label: root, path: root });
    let acc = root;
    for (const part of path.slice(root.length).split('/').filter(Boolean)) {
      acc = acc + '/' + part;
      out.push({ label: part, path: acc });
    }
    return out;
  });

  ngOnInit(): void {
    this.load();
  }

  protected child(name: string): string {
    return this.path() === '' ? name : `${this.path()}/${name}`;
  }

  protected open(path: string): void {
    this.path.set(path);
    this.offset.set(0);
    this.load();
  }

  protected page(direction: 1 | -1): void {
    this.offset.update((o) => Math.max(0, o + direction * PAGE_SIZE));
    this.load();
  }

  protected modified(iso: string): string {
    return iso ? new Date(iso).toLocaleString('it-IT') : '–';
  }

  protected load(): void {
    const mine = ++this.seq;
    this.loading.set(true);
    this.error.set('');
    this.system
      .nasList(this.path(), this.offset(), PAGE_SIZE)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (id) =>
          this.system
            .await<NasListResult>(id)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (c) => {
                if (mine !== this.seq) {
                  return; // a newer request replaced this one
                }
                this.loading.set(false);
                if (c.status === 'SUCCEEDED' && c.result) {
                  this.result.set(c.result);
                  if (this.path() === '') {
                    this.roots.set(c.result.entries.map((e) => e.name));
                  }
                } else {
                  this.result.set(null);
                  this.error.set(c.status === 'SUCCEEDED' ? 'Risposta vuota: riprova.' : describeNasFailure(c));
                }
              },
              error: () => this.fail(mine),
            }),
        error: () => this.fail(mine),
      });
  }

  private fail(mine: number): void {
    if (mine === this.seq) {
      this.loading.set(false);
      this.result.set(null);
      this.error.set('Operazione non riuscita.');
    }
  }
}

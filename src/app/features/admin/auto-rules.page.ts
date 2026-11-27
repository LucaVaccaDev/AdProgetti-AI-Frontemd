import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PageHeaderComponent } from '../../core/ui/page-header.component';

export interface AutoRule {
  id: string;
  label: string;
  enabled: boolean;
  /** Tenders this rule discarded since it exists. */
  rejected: number;
  /** Of those, the ones still among the discarded (the others expired or were recovered). */
  active: number;
}

/**
 * The rules that discard tenders by themselves (D-53). The patterns live on the Hub, in code: here an administrator
 * only switches a rule off or on and can take back what a rule discarded. A person's own decisions are never touched.
 */
@Component({
  selector: 'app-auto-rules-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeaderComponent],
  template: `
    <app-page-header category="Amministrazione" title="Scarto automatico delle gare">
      <button class="btn" type="button" [disabled]="loading()" (click)="load()">Aggiorna</button>
    </app-page-header>

    <p class="muted">
      Le gare che corrispondono a una regola attiva finiscono tra le <strong>Scartate</strong>, con il nome della regola come autore.
      Dalla pagina Gare ogni gara si recupera col pulsante di sempre. Una gara decisa o recuperata a mano non viene più toccata.
    </p>

    @if (message()) {
      <p [class]="messageOk() ? 'muted' : 'form-error'" role="status">{{ message() }}</p>
    }

    @if (loading()) {
      <p class="muted" role="status">Caricamento…</p>
    } @else if (rules().length === 0) {
      <section class="card"><p class="empty">Nessuna regola disponibile.</p></section>
    } @else {
      <div class="grid-3 kpis">
        <section class="card"><span class="kpi-label">Regole attive</span><div class="kpi-value">{{ enabledCount() }} <small>su {{ rules().length }}</small></div></section>
        <section class="card"><span class="kpi-label">Scartate ora da regole</span><div class="kpi-value">{{ activeTotal() }}</div></section>
      </div>

      <section class="card table-wrap" aria-label="Regole di scarto automatico">
        <table>
          <thead><tr><th>Regola</th><th>Stato</th><th>Scartate (in corso)</th><th>Azioni</th></tr></thead>
          <tbody>
            @for (r of rules(); track r.id) {
              <tr>
                <td>{{ r.label }}</td>
                <td><span class="tag">{{ r.enabled ? 'Attiva' : 'Spenta' }}</span></td>
                <td>{{ r.active }} <span class="muted">(da sempre {{ r.rejected }})</span></td>
                <td>
                  <button class="btn" type="button" [disabled]="busy()" (click)="toggle(r)">
                    {{ r.enabled ? 'Spegni' : 'Accendi' }}
                  </button>
                  @if (r.active > 0) {
                    @if (confirming() === r.id) {
                      <button class="btn btn-primary" type="button" [disabled]="busy()" (click)="recover(r)">Conferma: recupera {{ r.active }}</button>
                      <button class="btn" type="button" (click)="confirming.set(null)">Annulla</button>
                    } @else {
                      <button class="btn" type="button" [disabled]="busy()" (click)="confirming.set(r.id)">Recupera le scartate</button>
                    }
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </section>
      <p class="muted">Spegnere una regola non recupera le gare già scartate: per quelle usa «Recupera le scartate». Le gare recuperate non vengono scartate di nuovo.</p>
    }
  `,
})
export class AutoRulesPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);

  readonly rules = signal<AutoRule[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly message = signal('');
  readonly messageOk = signal(true);
  readonly confirming = signal<string | null>(null);
  readonly enabledCount = computed(() => this.rules().filter((r) => r.enabled).length);
  readonly activeTotal = computed(() => this.rules().reduce((n, r) => n + r.active, 0));

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.http.get<AutoRule[]>('/api/tender-auto-rules').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (list) => {
        this.rules.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.fail('Non riesco a leggere le regole.');
      },
    });
  }

  toggle(rule: AutoRule): void {
    this.busy.set(true);
    this.http
      .put<AutoRule[]>(`/api/tender-auto-rules/${encodeURIComponent(rule.id)}`, { enabled: !rule.enabled })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.rules.set(list);
          this.busy.set(false);
          this.ok(`Regola «${rule.label}» ${rule.enabled ? 'spenta' : 'accesa'}.`);
        },
        error: () => {
          this.busy.set(false);
          this.fail('Non sono riuscito a cambiare la regola.');
        },
      });
  }

  recover(rule: AutoRule): void {
    this.confirming.set(null);
    this.busy.set(true);
    this.http
      .post<{ recovered: number }>(`/api/tender-auto-rules/${encodeURIComponent(rule.id)}/recover`, {})
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (r) => {
          this.busy.set(false);
          this.ok(`Recuperate ${r.recovered} gare della regola «${rule.label}».`);
          this.load();
        },
        error: () => {
          this.busy.set(false);
          this.fail('Non sono riuscito a recuperare le gare.');
        },
      });
  }

  private ok(text: string): void {
    this.message.set(text);
    this.messageOk.set(true);
  }

  private fail(text: string): void {
    this.message.set(text);
    this.messageOk.set(false);
  }
}

import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { PageHeaderComponent } from '../../core/ui/page-header.component';
import {
  AI_FUNCTIONS,
  AiFunction,
  AiModelAssignResult,
  AiExternalTestResult,
  AiModelTestResult,
  AiModelsResponse,
  CommandView,
  EXTERNAL_AI_DETAILS,
  ServiceStatus,
  SystemService,
  describeFailure,
} from '../../core/system/system.service';

const GB = 1024 ** 3;
export const formatSize = (bytes: number): string => (bytes >= GB ? `${(bytes / GB).toFixed(1)} GB` : `${Math.round(bytes / 1024 ** 2)} MB`);

@Component({
  selector: 'app-ai-models-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeaderComponent],
  template: `
    <app-page-header category="Amministrazione" title="Modelli AI">
      @if (canManage()) {
        <button class="btn" type="button" [disabled]="busy()" (click)="refresh()">Aggiorna dallo studio</button>
      }
    </app-page-header>

    @if (message()) {
      <p [class]="messageOk() ? 'muted' : 'form-error'" role="status">{{ message() }}</p>
    }

    @if (loading()) {
      <p class="muted">Caricamento…</p>
    } @else if (!state()?.available) {
      <section class="card"><p class="empty">Nessun dato disponibile: lo studio non ha ancora inviato l’elenco dei modelli. Verifica che lo studio sia collegato.</p></section>
    } @else {
      <p class="muted">Ultimo aggiornamento: {{ updated() }}</p>

      <section class="card table-wrap" aria-label="Modelli installati">
        <h2>Modelli installati</h2>
        @if (models().length === 0) {
          <p class="empty">Nessun modello installato.</p>
        } @else {
          <table>
            <thead><tr><th>Modello</th><th>Dimensione</th><th>Memoria</th><th>Stato</th></tr></thead>
            <tbody>
              @for (m of models(); track m.name) {
                <tr>
                  <td>{{ m.name }}</td><td>{{ size(m.sizeBytes) }}</td>
                  <td>{{ m.loaded ? size(m.memoryBytes) : '–' }}</td>
                  <td><span class="tag">{{ m.loaded ? 'In memoria' : 'Disponibile' }}</span></td>
                </tr>
              }
            </tbody>
          </table>
        }
      </section>

      <section class="card table-wrap" aria-label="Assegnazione alle funzioni">
        <h2>Assegnazione alle funzioni</h2>
        <table>
          <thead><tr><th>Funzione</th><th>Modello</th>@if (canManage()) { <th>Azioni</th> }</tr></thead>
          <tbody>
            @for (f of functions; track f.code) {
              <tr>
                <td>{{ f.label }}</td>
                <td>
                  @if (canManage()) {
                    <select [attr.aria-label]="'Modello per ' + f.label" [disabled]="busy()" (change)="assign(f.code, $any($event.target).value)">
                      <option value="" [selected]="!assigned(f.code)">Non assegnato</option>
                      @for (m of models(); track m.name) {
                        <option [value]="m.name" [selected]="assigned(f.code) === m.name">{{ m.name }}</option>
                      }
                    </select>
                  } @else {
                    {{ assigned(f.code) ?? 'Non assegnato' }}
                  }
                </td>
                @if (canManage()) {
                  <td class="row-actions">
                    <button class="btn" type="button" [disabled]="busy() || !assigned(f.code)" (click)="test(f.code)">Test rapido</button>
                    @if (previous()[f.code]) {
                      <button class="btn" type="button" [disabled]="busy()" (click)="restore(f.code)">Ripristina {{ previous()[f.code] }}</button>
                    }
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      </section>
    }

    <section class="card" aria-label="AI esterna gratuita">
      <h2>AI esterna gratuita (FreeLLMAPI)</h2>
      <p class="muted">Solo per la ricerca generale e il fotoritocco, mai per email, commesse o documenti dello studio. Le risposte portano l’etichetta «Fonte: servizi AI esterni gratuiti». Se non risponde o la quota è finita, la domanda passa all’AI locale.</p>
      <p>
        <span class="tag">{{ externalLabel() }}</span>
        @if (externalDetail()) { <span class="muted"> {{ externalDetail() }}</span> }
      </p>
      @if (canManage()) {
        <button class="btn" type="button" [disabled]="busy()" (click)="testExternal()">Prova FreeLLMAPI</button>
      }
    </section>
  `,
  styles: `
    h2 { font-size: 17px; margin-bottom: var(--s1); }
    section { margin-bottom: var(--s2); }
    .row-actions { display: flex; gap: var(--s1); flex-wrap: wrap; }
  `,
})
export class AiModelsPage implements OnInit {
  private readonly system = inject(SystemService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly auth = inject(AuthService);

  protected readonly functions = AI_FUNCTIONS;
  protected readonly state = signal<AiModelsResponse | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly message = signal('');
  protected readonly messageOk = signal(true);
  protected readonly previous = signal<Partial<Record<AiFunction, string>>>({});

  protected readonly canManage = computed(() => this.auth.hasPermission('SETTINGS_MANAGE'));
  protected readonly models = computed(() => this.state()?.data?.models ?? []);
  protected readonly updated = computed(() => {
    const at = this.state()?.updatedAt;
    return at ? new Date(at).toLocaleString('it-IT') : '–';
  });
  protected readonly size = formatSize;
  protected readonly external = signal<ServiceStatus | null>(null);
  protected readonly externalLabel = computed(() => {
    switch (this.external()?.state) {
      case 'UP': return 'Collegato';
      case 'DEGRADED': return 'Problema';
      case 'DOWN': return 'Non risponde';
      case 'NOT_CONFIGURED': return 'Non configurato';
      default: return 'Stato sconosciuto';
    }
  });
  protected readonly externalDetail = computed(() => {
    const detail = this.external()?.detail;
    return detail ? (EXTERNAL_AI_DETAILS[detail] ?? '') : '';
  });

  ngOnInit(): void {
    this.load();
    this.system.status().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (st) => this.external.set(st.edgeServices.find((x) => x.name === 'freellmapi') ?? null),
      error: () => this.external.set(null),
    });
  }

  protected testExternal(): void {
    this.run<AiExternalTestResult>(this.system.testExternalAi(), '', (c) => {
      const r = c.result;
      if (r?.ok) {
        this.say(`Prova riuscita: ${r.routedVia ?? 'servizio esterno'} in ${(r.latencyMs / 1000).toFixed(1)} s. Fonte: servizi AI esterni gratuiti.`, true);
      } else {
        this.say(`Prova non riuscita${r?.error ? `: ${EXTERNAL_AI_DETAILS[r.error] ?? r.error}` : ''}.`, false);
      }
    });
  }

  protected assigned(fn: AiFunction): string | undefined {
    return this.state()?.data?.assignments?.[fn];
  }

  protected refresh(): void {
    this.run(this.system.refreshModels(), 'Elenco aggiornato.', () => this.load());
  }

  protected test(fn: AiFunction): void {
    const model = this.assigned(fn);
    if (!model) {
      return;
    }
    this.run<AiModelTestResult>(this.system.testModel(model, fn), '', (c) => {
      const r = c.result;
      if (r?.ok) {
        this.say(`Test riuscito: ${r.model} in ${(r.latencyMs / 1000).toFixed(1)} s (${r.tokensPerSecond.toFixed(1)} token/s).`, true);
      } else {
        this.say(`Test non riuscito${r?.error ? ` (${r.error})` : ''}.`, false);
      }
    });
  }

  protected assign(fn: AiFunction, model: string): void {
    if (!model || model === this.assigned(fn)) {
      return;
    }
    this.run<AiModelAssignResult>(this.system.assign(fn, model), 'Modello assegnato.', (c) => {
      const prev = c.result?.previousModel;
      if (prev) {
        this.previous.update((p) => ({ ...p, [fn]: prev }));
      }
      this.load();
    });
  }

  protected restore(fn: AiFunction): void {
    const prev = this.previous()[fn];
    if (!prev) {
      return;
    }
    this.run(this.system.assign(fn, prev), 'Modello precedente ripristinato.', () => {
      this.previous.update((p) => ({ ...p, [fn]: undefined }));
      this.load();
    });
  }

  private load(): void {
    this.system.models().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r) => { this.state.set(r); this.loading.set(false); },
      error: () => { this.loading.set(false); this.say('Impossibile leggere i modelli.', false); },
    });
  }

  private run<R>(issue: Observable<string>, okText: string, done: (c: CommandView<R>) => void): void {
    this.busy.set(true);
    this.message.set('');
    issue.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (id) => this.system.await<R>(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (c) => {
          this.busy.set(false);
          if (c.status === 'SUCCEEDED') {
            if (okText) { this.say(okText, true); }
            done(c);
          } else {
            this.say(describeFailure(c), false);
          }
        },
        error: () => { this.busy.set(false); this.say('Impossibile leggere l’esito.', false); },
      }),
      error: () => { this.busy.set(false); this.say('Operazione non consentita o non disponibile.', false); },
    });
  }

  private say(text: string, ok: boolean): void {
    this.message.set(text);
    this.messageOk.set(ok);
  }
}

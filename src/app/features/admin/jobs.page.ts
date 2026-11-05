import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, interval } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { PageHeaderComponent } from '../../core/ui/page-header.component';
import {
  JOB_LABELS,
  JOB_STATUS_LABELS,
  JobItem,
  JobsResponse,
  MANUAL_JOB_TYPES,
  SystemService,
  describeFailure,
} from '../../core/system/system.service';

const fmt = (iso: string | null): string => (iso ? new Date(iso).toLocaleString('it-IT') : '–');

@Component({
  selector: 'app-jobs-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeaderComponent],
  template: `
    <app-page-header category="Amministrazione" title="Lavori">
      @if (canManage()) {
        @for (t of manualTypes; track t) {
          <button class="btn btn-primary" type="button" [disabled]="busy()" (click)="run(t)">Esegui ora: {{ label(t) }}</button>
        }
      }
    </app-page-header>

    @if (message()) {
      <p [class]="messageOk() ? 'muted' : 'form-error'" role="status">{{ message() }}</p>
    }

    @if (loading()) {
      <p class="muted">Caricamento…</p>
    } @else if (!state()?.available) {
      <section class="card"><p class="empty">Nessun dato disponibile: lo studio non ha ancora inviato lo stato dei lavori. Verifica che lo studio sia collegato.</p></section>
    } @else {
      <p class="muted">Ultimo aggiornamento: {{ updated() }}</p>

      <div class="grid-3 kpis">
        <section class="card"><span class="kpi-label">In coda</span><div class="kpi-value">{{ counts()?.queued }}</div></section>
        <section class="card"><span class="kpi-label">In corso</span><div class="kpi-value">{{ counts()?.running }}</div></section>
        <section class="card"><span class="kpi-label">Ultime 24 ore</span>
          <div class="kpi-value">{{ counts()?.succeededLast24h }} <small>riusciti</small> · {{ counts()?.failedLast24h }} <small>falliti</small></div></section>
      </div>

      <section class="card table-wrap" aria-label="Pianificazioni">
        <h2>Pianificazioni</h2>
        @if (schedules().length === 0) {
          <p class="empty">Nessuna pianificazione configurata.</p>
        } @else {
          <table>
            <thead><tr><th>Nome</th><th>Lavoro</th><th>Orari ({{ schedules()[0].zone }})</th><th>Stato</th><th>Ultimo slot</th></tr></thead>
            <tbody>
              @for (s of schedules(); track s.name) {
                <tr>
                  <td>{{ s.name }}</td><td>{{ label(s.jobType) }}</td><td>{{ s.times.join(' · ') }}</td>
                  <td><span class="tag">{{ s.enabled ? 'Attiva' : 'Non ancora attiva' }}</span></td>
                  <td>{{ fmtDate(s.lastSlot) }}</td>
                </tr>
              }
            </tbody>
          </table>
        }
      </section>

      <section class="card table-wrap" aria-label="Ultimi lavori">
        <h2>Ultimi lavori</h2>
        @if (recent().length === 0) {
          <p class="empty">Nessun lavoro eseguito.</p>
        } @else {
          <table>
            <thead><tr><th>Lavoro</th><th>Stato</th><th>Tentativi</th><th>Creato</th><th>Terminato</th><th>Errore</th>@if (canManage()) { <th></th> }</tr></thead>
            <tbody>
              @for (j of recent(); track j.id) {
                <tr>
                  <td>{{ label(j.type) }}</td>
                  <td><span class="tag">{{ statusLabel(j.status) }}</span></td>
                  <td>{{ j.attempts }}/{{ j.maxAttempts }}</td>
                  <td>{{ fmtDate(j.createdAt) }}</td><td>{{ fmtDate(j.finishedAt) }}</td>
                  <td>{{ j.errorCode ?? '–' }}</td>
                  @if (canManage()) {
                    <td>
                      @if (j.cancellable) {
                        <button class="btn" type="button" [disabled]="busy()" (click)="cancel(j)">Annulla</button>
                      }
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        }
      </section>
    }
  `,
  styles: `
    h2 { font-size: 17px; margin-bottom: var(--s1); }
    section { margin-bottom: var(--s2); }
    .kpis { margin-bottom: var(--s2); }
    small { font-size: 13px; color: var(--text-muted); }
  `,
})
export class JobsPage implements OnInit {
  private readonly system = inject(SystemService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly auth = inject(AuthService);

  protected readonly manualTypes = MANUAL_JOB_TYPES;
  protected readonly state = signal<JobsResponse | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly message = signal('');
  protected readonly messageOk = signal(true);

  protected readonly canManage = computed(() => this.auth.hasPermission('SETTINGS_MANAGE'));
  protected readonly counts = computed(() => this.state()?.data?.counts);
  protected readonly recent = computed(() => this.state()?.data?.recent ?? []);
  protected readonly schedules = computed(() => this.state()?.data?.schedules ?? []);
  protected readonly updated = computed(() => fmt(this.state()?.updatedAt ?? null));
  protected readonly fmtDate = fmt;

  ngOnInit(): void {
    this.load();
    interval(5000).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.load());
  }

  protected label(type: string): string {
    return JOB_LABELS[type] ?? type;
  }

  protected statusLabel(status: string): string {
    return JOB_STATUS_LABELS[status] ?? status;
  }

  protected run(type: string): void {
    this.act(this.system.runJob(type), 'Lavoro avviato.');
  }

  protected cancel(job: JobItem): void {
    this.act(this.system.cancelJob(job.id), 'Annullamento richiesto.');
  }

  private load(): void {
    this.system.jobs().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r) => { this.state.set(r); this.loading.set(false); },
      error: () => { this.loading.set(false); this.say('Impossibile leggere i lavori.', false); },
    });
  }

  private act(issue: Observable<string>, okText: string): void {
    this.busy.set(true);
    this.message.set('');
    issue.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (id) => this.system.await(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (c) => {
          this.busy.set(false);
          if (c.status === 'SUCCEEDED') {
            this.say(okText, true);
            this.load();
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

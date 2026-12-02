import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import {
  PROFESSIONS,
  Professional,
  QUALIFICATIONS,
  RELATIONS,
  StudioProfile,
  StudioService,
  TurnoverStatus,
  TurnoverYear,
} from '../../core/references/studio.service';

const eur = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' });
const text = (v = '') => new FormControl(v, { nonNullable: true });

interface QualificationDraft {
  on: boolean;
  note: string | null;
  expiresOn: string;
}

/**
 * Turnover per year and professionals of the studio (D-67), inside the references page. The data come from the Edge
 * and are shown as plain text; what is not confirmed is always labelled.
 */
@Component({
  selector: 'app-studio-profile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    @if (error()) {
      <p class="form-error" role="alert">{{ error() }}</p>
    }
    @if (busy()) {
      <p class="muted" role="status">Attendo lo studio…</p>
    }

    @if (profile(); as data) {
      @if (section() === 'turnover') {
        <p class="muted">Un valore provvisorio non viene mai presentato come certo nel confronto con le gare.</p>
        <section class="card">
          <table>
            <caption class="sr-only">Fatturato per anno</caption>
            <thead><tr><th>Anno</th><th>Fatturato</th><th>Stato</th><th>Fonte</th><th><span class="sr-only">Azioni</span></th></tr></thead>
            <tbody>
              @for (t of data.turnover; track t.year) {
                <tr>
                  <th scope="row">{{ t.year }}</th>
                  <td class="num">{{ money(t.amount) }}</td>
                  <td><span class="pill" [class.warn]="t.status === 'PROVVISORIO'">{{ t.status === 'DICHIARATO' ? 'Dichiarato' : 'Provvisorio' }}</span></td>
                  <td class="muted">{{ t.source }}</td>
                  <td><button type="button" class="btn" (click)="editYear(t)">Modifica</button></td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="muted">Nessun fatturato caricato.</td></tr>
              }
            </tbody>
          </table>
        </section>

        <form class="card form" [formGroup]="turnoverForm" (ngSubmit)="saveYear()" aria-label="Fatturato di un anno">
          <h2>Aggiungi o correggi un anno</h2>
          <label>Anno <input type="number" formControlName="year" min="1990" max="2100" /></label>
          <label>Fatturato (€) <input type="number" formControlName="amount" min="0" step="0.01" /></label>
          <label>Stato
            <select formControlName="status">
              <option value="PROVVISORIO">Provvisorio</option>
              <option value="DICHIARATO">Dichiarato</option>
            </select>
          </label>
          <label class="wide">Fonte <input type="text" formControlName="source" maxlength="300" /></label>
          <div class="actions"><button type="submit" class="btn btn-primary" [disabled]="turnoverForm.invalid || busy()">Salva anno</button></div>
        </form>
      } @else {
        <p class="muted">«Da verificare» vuol dire che i dati vengono dal sito o non sono ancora confermati. Una qualifica assente qui non significa che manchi.</p>
        <div class="actions"><button type="button" class="btn btn-primary" (click)="editPerson(null)">Aggiungi persona</button></div>

        @if (editing()) {
          <form class="card form" [formGroup]="personForm" (ngSubmit)="savePerson()" aria-label="Scheda della persona">
            <h2>{{ editingId() === null ? 'Nuova persona' : 'Modifica persona' }}</h2>
            <label>Nome <input type="text" formControlName="name" maxlength="120" /></label>
            <label>Ruolo nello studio <input type="text" formControlName="siteRole" maxlength="200" /></label>
            <label>Rapporto
              <select formControlName="relation">
                @for (r of relations; track r[0]) { <option [value]="r[0]">{{ r[1] }}</option> }
              </select>
            </label>
            <fieldset class="wide">
              <legend>Professione</legend>
              @for (p of professions; track p[0]) {
                <label class="check"><input type="checkbox" [checked]="chosen().includes(p[0])" (change)="toggleProfession(p[0])" /> {{ p[1] }}</label>
              }
            </fieldset>
            <label>Albo <input type="text" formControlName="register" maxlength="120" /></label>
            <label>Numero di iscrizione <input type="text" formControlName="registerNumber" maxlength="40" /></label>
            <label>Iscritto dal <input type="date" formControlName="registeredOn" /></label>
            <label>Nello studio dal <input type="date" formControlName="startedOn" /></label>
            <label>Fino al <input type="date" formControlName="endedOn" /></label>
            <fieldset class="wide">
              <legend>Abilitazioni e specializzazioni (scadenza facoltativa)</legend>
              @for (q of qualifications; track q[0]) {
                <div class="qual">
                  <label class="check"><input type="checkbox" [checked]="draft(q[0]).on" (change)="toggleQualification(q[0])" /> {{ q[1] }}</label>
                  @if (draft(q[0]).on) {
                    <input type="date" [attr.aria-label]="'Scadenza ' + q[1]" [value]="draft(q[0]).expiresOn" (change)="expiry(q[0], $event)" />
                  }
                </div>
              }
            </fieldset>
            <label class="check wide"><input type="checkbox" formControlName="confirmed" /> Ho verificato questi dati: segnali come confermati</label>
            <div class="actions">
              <button type="submit" class="btn btn-primary" [disabled]="personForm.invalid || busy()">Salva</button>
              <button type="button" class="btn" (click)="editing.set(false)">Annulla</button>
            </div>
          </form>
        }

        <ul class="list">
          @for (p of data.staff; track p.id) {
            <li class="card">
              <div class="head">
                <strong>{{ p.name }}</strong>
                <span class="pill" [class.warn]="!p.confirmed">{{ p.confirmed ? 'Confermato' : 'Da verificare' }}</span>
              </div>
              <div class="muted">{{ describe(p) }}</div>
              @if (p.qualifications.length) {
                <div class="tags">
                  @for (q of p.qualifications; track q.code) {
                    <span class="tag">{{ qualificationLabel(q.code) }}@if (q.expiresOn) { · scade il {{ date(q.expiresOn) }}}</span>
                  }
                </div>
              }
              <div class="actions">
                <button type="button" class="btn" (click)="editPerson(p)">Modifica</button>
                @if (removing() === p.id) {
                  <button type="button" class="btn" [disabled]="busy()" (click)="remove(p)">Conferma eliminazione</button>
                  <button type="button" class="btn" (click)="removing.set(null)">Annulla</button>
                } @else {
                  <button type="button" class="btn" (click)="removing.set(p.id)">Elimina</button>
                }
              </div>
            </li>
          } @empty {
            <li class="muted">Nessuna persona in archivio.</li>
          }
        </ul>
      }
    }
  `,
  styles: `
    .card { padding: var(--s2); margin-bottom: var(--s2); }
    table { width: 100%; border-collapse: collapse; }
    th, td { text-align: left; padding: 6px 8px; vertical-align: middle; }
    .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .form { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: var(--s1) var(--s2); }
    .form h2 { grid-column: 1 / -1; font-size: 17px; margin: 0; }
    .form label { display: grid; gap: 4px; }
    .form input:not([type='checkbox']), .form select { height: 38px; min-width: 0; }
    .wide, .form .actions { grid-column: 1 / -1; }
    .form label.check { display: flex; gap: 6px; align-items: center; }
    fieldset { display: flex; flex-wrap: wrap; gap: var(--s1) var(--s2); border: 1px solid var(--border, #ccc); border-radius: 8px; }
    .qual { display: flex; gap: 6px; align-items: center; }
    .list { list-style: none; margin: var(--s2) 0; padding: 0; }
    .head { display: flex; justify-content: space-between; gap: var(--s2); }
    .tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
    .tag { font-size: 13px; padding: 2px 8px; border-radius: 6px; background: rgba(127, 127, 127, 0.15); }
    .pill { font-size: 13px; padding: 2px 10px; border-radius: 999px; white-space: nowrap; background: rgba(34, 160, 80, 0.18); }
    .pill.warn { background: rgba(230, 170, 20, 0.25); }
    .actions { display: flex; gap: var(--s1); margin-top: var(--s1); }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  `,
})
export class StudioProfileView implements OnInit {
  readonly section = input.required<'turnover' | 'staff'>();

  private readonly service = inject(StudioService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly relations = Object.entries(RELATIONS);
  protected readonly professions = Object.entries(PROFESSIONS);
  protected readonly qualifications = Object.entries(QUALIFICATIONS);

  protected readonly profile = signal<StudioProfile | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly editing = signal(false);
  protected readonly editingId = signal<number | null>(null);
  protected readonly removing = signal<number | null>(null);
  protected readonly chosen = signal<string[]>([]);
  private readonly drafts = signal<Record<string, QualificationDraft>>({});

  protected readonly turnoverForm = new FormGroup({
    year: new FormControl<number | null>(null, [Validators.required, Validators.min(1990), Validators.max(2100)]),
    amount: new FormControl<number | null>(null, [Validators.required, Validators.min(0)]),
    status: new FormControl<TurnoverStatus>('PROVVISORIO', { nonNullable: true }),
    source: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/)] }),
  });

  protected readonly personForm = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/)] }),
    siteRole: text(),
    relation: text('NON_INDICATO'),
    register: text(),
    registerNumber: text(),
    registeredOn: text(),
    startedOn: text(),
    endedOn: text(),
    confirmed: new FormControl(false, { nonNullable: true }),
  });

  ngOnInit(): void {
    this.run(this.service.profile());
  }

  protected money(v: number): string {
    return eur.format(v);
  }

  protected date(iso: string): string {
    return new Date(iso + 'T00:00:00').toLocaleDateString('it-IT');
  }

  protected qualificationLabel(code: string): string {
    return QUALIFICATIONS[code] ?? 'Altra qualifica';
  }

  protected describe(p: Professional): string {
    const parts = [
      p.professions.map((c) => PROFESSIONS[c] ?? c).join(', ') || 'Professione non indicata',
      RELATIONS[p.relation] ?? p.relation,
      p.siteRole,
      p.register ? `${p.register}${p.registerNumber ? ' n. ' + p.registerNumber : ''}` : null,
      p.endedOn ? `uscito il ${this.date(p.endedOn)}` : null,
    ];
    return parts.filter(Boolean).join(' · ');
  }

  protected editYear(t: TurnoverYear): void {
    this.turnoverForm.setValue({ year: t.year, amount: t.amount, status: t.status, source: t.source });
  }

  protected saveYear(): void {
    const v = this.turnoverForm.getRawValue();
    if (this.turnoverForm.invalid || v.year === null || v.amount === null) return;
    this.run(this.service.saveTurnover({ year: v.year, amount: v.amount, status: v.status, source: v.source.trim() }), () =>
      this.turnoverForm.reset(),
    );
  }

  protected editPerson(p: Professional | null): void {
    this.editingId.set(p?.id ?? null);
    this.personForm.reset({
      name: p?.name ?? '',
      siteRole: p?.siteRole ?? '',
      relation: p?.relation ?? 'NON_INDICATO',
      register: p?.register ?? '',
      registerNumber: p?.registerNumber ?? '',
      registeredOn: p?.registeredOn ?? '',
      startedOn: p?.startedOn ?? '',
      endedOn: p?.endedOn ?? '',
      confirmed: p?.confirmed ?? false,
    });
    this.chosen.set([...(p?.professions ?? [])]);
    this.drafts.set(
      Object.fromEntries((p?.qualifications ?? []).map((q) => [q.code, { on: true, note: q.note, expiresOn: q.expiresOn ?? '' }])),
    );
    this.editing.set(true);
  }

  protected draft(code: string): QualificationDraft {
    return this.drafts()[code] ?? { on: false, note: null, expiresOn: '' };
  }

  protected toggleProfession(code: string): void {
    this.chosen.update((c) => (c.includes(code) ? c.filter((x) => x !== code) : [...c, code]));
  }

  protected toggleQualification(code: string): void {
    const d = this.draft(code);
    this.drafts.update((all) => ({ ...all, [code]: { ...d, on: !d.on } }));
  }

  protected expiry(code: string, event: Event): void {
    const expiresOn = (event.target as HTMLInputElement).value;
    this.drafts.update((all) => ({ ...all, [code]: { ...this.draft(code), expiresOn } }));
  }

  protected savePerson(): void {
    if (this.personForm.invalid) return;
    const v = this.personForm.getRawValue();
    const orNull = (s: string) => s.trim() || null;
    const person: Professional = {
      id: this.editingId(),
      name: v.name.trim(),
      siteRole: orNull(v.siteRole),
      relation: v.relation,
      professions: this.chosen(),
      register: orNull(v.register),
      registerNumber: orNull(v.registerNumber),
      registeredOn: orNull(v.registeredOn),
      qualifications: Object.entries(this.drafts())
        .filter(([, d]) => d.on)
        .map(([code, d]) => ({ code, note: d.note, expiresOn: orNull(d.expiresOn) })),
      startedOn: orNull(v.startedOn),
      endedOn: orNull(v.endedOn),
      confirmed: v.confirmed,
    };
    this.run(this.service.saveProfessional(person), () => this.editing.set(false));
  }

  protected remove(p: Professional): void {
    if (p.id === null) return;
    this.run(this.service.removeProfessional(p.id), () => this.removing.set(null));
  }

  /** Every answer is the whole profile as it is on the Edge: the page never guesses. */
  private run(call: Observable<StudioProfile>, done?: () => void): void {
    this.busy.set(true);
    this.error.set('');
    call.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (p) => {
        this.profile.set(p);
        this.busy.set(false);
        done?.();
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.error.set(e instanceof Error && e.message ? e.message : 'Operazione non riuscita.');
      },
    });
  }
}

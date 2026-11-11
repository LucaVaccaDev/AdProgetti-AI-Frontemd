import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { User } from '../../core/auth/auth.models';
import { ROLE_LABELS } from '../../core/nav/nav.config';
import { PageHeaderComponent } from '../../core/ui/page-header.component';

@Component({
  selector: 'app-users-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, PageHeaderComponent],
  template: `
    <app-page-header category="Amministrazione" title="Utenti e ruoli">
      <button class="btn btn-primary" type="button" (click)="creating.set(!creating())">
        {{ creating() ? 'Annulla' : 'Nuovo utente' }}
      </button>
    </app-page-header>

    @if (message()) {
      <p class="form-error" role="alert">{{ message() }}</p>
    }

    @if (creating()) {
      <form class="card create" [formGroup]="form" (ngSubmit)="create()" novalidate>
        <div class="grid">
          <div><label for="u-username">Nome utente</label>
            <input id="u-username" formControlName="username" autocomplete="off" /></div>
          <div><label for="u-name">Nome visualizzato</label>
            <input id="u-name" formControlName="displayName" autocomplete="off" /></div>
          <div><label for="u-email">Email (facoltativa)</label>
            <input id="u-email" type="email" formControlName="email" autocomplete="off" /></div>
          <div><label for="u-password">Password iniziale (min. 12 caratteri)</label>
            <input id="u-password" type="password" formControlName="password" autocomplete="new-password" /></div>
        </div>
        <fieldset>
          <legend>Ruoli</legend>
          @for (r of roles; track r.code) {
            <label class="check">
              <input type="checkbox" [checked]="selectedRoles().includes(r.code)" (change)="toggleRole(r.code)" />
              {{ r.label }}
            </label>
          }
        </fieldset>
        <button class="btn btn-primary" type="submit" [disabled]="busy()">Crea utente</button>
      </form>
    }

    <section class="card table-wrap">
      <table>
        <thead><tr><th>Utente</th><th>Ruoli</th><th>Stato</th><th></th></tr></thead>
        <tbody>
          @for (u of users(); track u.id) {
            <tr>
              <td><b>{{ u.displayName }}</b><br /><small>{{ u.username }}</small></td>
              <td>{{ roleNames(u) }}</td>
              <td><span class="tag" [class.off]="!u.enabled">{{ u.enabled ? 'Attivo' : 'Disattivato' }}</span></td>
              <td class="actions">
                <button class="btn" type="button" (click)="toggleEnabled(u)">{{ u.enabled ? 'Disattiva' : 'Riattiva' }}</button>
                <button class="btn" type="button" (click)="editRoles(u)">Ruoli</button>
                <button class="btn" type="button" (click)="resetFor.set(resetFor() === u.id ? null : u.id)">Password</button>
              </td>
            </tr>
            @if (rolesFor() === u.id) {
              <tr class="reset-row">
                <td colspan="4">
                  <fieldset>
                    <legend>Ruoli di {{ u.username }}</legend>
                    @for (r of roles; track r.code) {
                      <label class="check">
                        <input type="checkbox" [checked]="draftRoles().includes(r.code)" (change)="toggleDraft(r.code)" />
                        {{ r.label }}
                      </label>
                    }
                  </fieldset>
                  <div class="inline">
                    <button class="btn btn-primary" type="button" [disabled]="draftRoles().length === 0" (click)="saveRoles(u)">Salva ruoli</button>
                    <button class="btn" type="button" (click)="rolesFor.set(null)">Annulla</button>
                  </div>
                </td>
              </tr>
            }
            @if (resetFor() === u.id) {
              <tr class="reset-row">
                <td colspan="4">
                  <label [for]="'pw-' + u.id">Nuova password per {{ u.username }} (min. 12 caratteri)</label>
                  <div class="inline">
                    <input [id]="'pw-' + u.id" type="password" autocomplete="new-password" #pw />
                    <button class="btn btn-primary" type="button" (click)="resetPassword(u, pw.value); pw.value = ''">Imposta</button>
                  </div>
                </td>
              </tr>
            }
          } @empty {
            <tr><td colspan="4" class="muted">Nessun utente.</td></tr>
          }
        </tbody>
      </table>
    </section>
  `,
  styles: `
    .create { margin-bottom: var(--s2); display: grid; gap: var(--s2); }
    .grid { display: grid; gap: var(--s2); grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
    fieldset { border: 0; border-radius: var(--radius-ctl); background: var(--bg-soft); display: flex; flex-wrap: wrap; gap: var(--s1) var(--s3); padding: var(--s2); margin: 0; }
    legend { font-size: 12px; padding: 0 var(--s1); color: var(--muted); }
    .check { display: inline-flex; align-items: center; gap: var(--s1); color: var(--text); font-size: 14px; margin: 0; }
    .check input { width: auto; height: auto; }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    th, td { text-align: left; padding: var(--s2); border-bottom: 1px solid var(--line); vertical-align: middle; }
    th { font-size: 12px; font-weight: 400; color: var(--muted); }
    small, .muted { color: var(--muted); }
    .actions { display: flex; gap: var(--s1); justify-content: flex-end; flex-wrap: wrap; }
    .tag.off { background: var(--bg-soft); color: var(--muted); }
    .inline { display: flex; gap: var(--s1); max-width: 420px; }
    .reset-row td { background: var(--bg-soft); }
  `,
})
export class UsersPage implements OnInit {
  private readonly http = inject(HttpClient);

  protected readonly roles = Object.entries(ROLE_LABELS).map(([code, label]) => ({ code, label }));
  protected readonly users = signal<User[]>([]);
  protected readonly creating = signal(false);
  protected readonly busy = signal(false);
  protected readonly message = signal<string | null>(null);
  protected readonly resetFor = signal<string | null>(null);
  protected readonly selectedRoles = signal<string[]>(['COLLABORATOR']);
  protected readonly rolesFor = signal<string | null>(null);
  protected readonly draftRoles = signal<string[]>([]);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    username: ['', [Validators.required, Validators.minLength(3), Validators.pattern(/^[A-Za-z0-9._-]+$/)]],
    displayName: ['', [Validators.required]],
    email: ['', [Validators.email]],
    password: ['', [Validators.required, Validators.minLength(12)]],
  });

  ngOnInit(): void {
    this.load();
  }

  protected roleNames(u: User): string {
    return u.roles.map((r) => ROLE_LABELS[r] ?? r).join(', ');
  }

  protected toggleRole(code: string): void {
    this.selectedRoles.update((cur) => (cur.includes(code) ? cur.filter((c) => c !== code) : [...cur, code]));
  }

  protected create(): void {
    if (this.form.invalid || this.selectedRoles().length === 0) {
      this.message.set('Compila i campi obbligatori (password di almeno 12 caratteri) e scegli almeno un ruolo.');
      return;
    }
    this.busy.set(true);
    const { email, ...rest } = this.form.getRawValue();
    this.http
      .post<User>('/api/admin/users', { ...rest, email: email || null, roles: this.selectedRoles() })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.message.set(null);
          this.creating.set(false);
          this.form.reset();
          this.selectedRoles.set(['COLLABORATOR']);
          this.load();
        },
        error: (e: unknown) => {
          this.busy.set(false);
          this.fail(e);
        },
      });
  }

  protected toggleEnabled(u: User): void {
    this.http.patch<User>(`/api/admin/users/${u.id}`, { enabled: !u.enabled }).subscribe({
      next: () => {
        this.message.set(null);
        this.load();
      },
      error: (e: unknown) => this.fail(e),
    });
  }

  protected editRoles(u: User): void {
    if (this.rolesFor() === u.id) {
      this.rolesFor.set(null);
      return;
    }
    this.draftRoles.set([...u.roles]);
    this.rolesFor.set(u.id);
  }

  protected toggleDraft(code: string): void {
    this.draftRoles.update((cur) => (cur.includes(code) ? cur.filter((c) => c !== code) : [...cur, code]));
  }

  /** The Hub checks the roles, keeps at least one active administrator and ends the user's sessions so permissions are re-read. */
  protected saveRoles(u: User): void {
    this.http.patch<User>(`/api/admin/users/${u.id}`, { roles: this.draftRoles() }).subscribe({
      next: () => {
        this.message.set(null);
        this.rolesFor.set(null);
        this.load();
      },
      error: (e: unknown) => this.fail(e),
    });
  }

  protected resetPassword(u: User, newPassword: string): void {
    this.http.post<void>(`/api/admin/users/${u.id}/password`, { newPassword }).subscribe({
      next: () => {
        this.message.set(null);
        this.resetFor.set(null);
      },
      error: (e: unknown) => this.fail(e),
    });
  }

  private load(): void {
    this.http.get<User[]>('/api/admin/users').subscribe({
      next: (users) => this.users.set(users),
      error: (e: unknown) => this.fail(e),
    });
  }

  private fail(e: unknown): void {
    const detail = e instanceof HttpErrorResponse ? (e.error as { detail?: string } | null)?.detail : undefined;
    this.message.set(detail ?? 'Operazione non riuscita.');
  }
}

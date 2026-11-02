import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-login-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    <main class="login">
      <form class="login-card" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <img class="login-logo" src="logo.png" alt="AD Progetti" width="120" height="65" />
        <span class="overline">AD Progetti AI Hub</span>
        <h1>Accedi</h1>

        <label for="username">Nome utente</label>
        <input id="username" type="text" formControlName="username" autocomplete="username" autocapitalize="none" />

        <label for="password">Password</label>
        <input id="password" type="password" formControlName="password" autocomplete="current-password" />

        @if (error()) {
          <p class="form-error" role="alert">{{ error() }}</p>
        }

        <button class="btn btn-primary" type="submit" [disabled]="busy()">
          {{ busy() ? 'Accesso in corso…' : 'Accedi' }}
        </button>
      </form>
    </main>
  `,
  styles: `
    .login { min-height: 100vh; display: grid; place-items: center; padding: 20px;
      background: linear-gradient(158deg, var(--sidebar), var(--sidebar-2) 55%, var(--sidebar)); }
    .login-card { width: min(400px, 100%); background: #fff; border-radius: var(--radius);
      padding: 30px 28px; display: flex; flex-direction: column; gap: 8px;
      box-shadow: 0 20px 60px rgba(0, 0, 0, .25); }
    .login-logo { align-self: flex-start; height: 56px; width: auto; margin-bottom: 6px; }
    h1 { font-size: 26px; margin: 0 0 8px; }
    label { font-size: 12px; font-weight: 700; margin-top: 6px; }
    .btn { margin-top: 14px; min-height: 42px; }
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required]],
  });

  protected submit(): void {
    if (this.form.invalid) {
      this.error.set('Inserisci nome utente e password.');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    const { username, password } = this.form.getRawValue();
    this.auth.login(username, password).subscribe({
      next: () => void this.router.navigate(['/']),
      error: (e: unknown) => {
        this.busy.set(false);
        this.form.controls.password.reset();
        // Same generic text for any authentication failure (CLAUDE.md 9.6).
        const unauthorized = e instanceof HttpErrorResponse && e.status === 401;
        this.error.set(unauthorized ? 'Credenziali non valide.' : 'Servizio non raggiungibile. Riprova tra poco.');
      },
    });
  }
}

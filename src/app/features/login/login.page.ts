import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { UiButtonComponent } from '../../core/ui/ui-button.component';

@Component({
  selector: 'app-login-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, UiButtonComponent],
  template: `
    <main class="login">
      <form class="login-card" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <span class="login-logo"><img src="logo.png" alt="AD Progetti" width="72" height="39" /></span>
        <span class="muted">Zio Pino · AD Progetti srl</span>
        <h1>Accedi</h1>

        <label for="username">Nome utente</label>
        <input id="username" type="text" formControlName="username" autocomplete="username" autocapitalize="none" />

        <label for="password">Password</label>
        <input id="password" type="password" formControlName="password" autocomplete="current-password" />

        @if (error()) {
          <p class="form-error" role="alert">{{ error() }}</p>
        }

        <button uiButton variant="primary" type="submit" [disabled]="busy()">
          {{ busy() ? 'Accesso in corso…' : 'Accedi' }}
        </button>
      </form>
    </main>
  `,
  styles: `
    .login { min-height: 100vh; display: grid; place-items: center; padding: var(--s2); background: var(--bg-page); }
    .login-card { width: min(400px, 100%); background: var(--bg-card); border-radius: var(--radius-card); box-shadow: var(--shadow-card);
      padding: var(--s4); display: flex; flex-direction: column; gap: var(--s1); }
    .login-logo { width: 64px; height: 64px; border-radius: 50%; background: var(--blue); display: grid; place-items: center; margin-bottom: var(--s1); }
    .login-logo img { width: 40px; height: auto; }
    h1 { font-size: 30px; letter-spacing: -0.02em; margin: 0 0 var(--s1); }
    label { margin-top: var(--s1); }
    button[uiButton] { margin-top: var(--s2); }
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

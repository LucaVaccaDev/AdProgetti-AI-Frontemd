import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { throwError } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { LoginPage } from './login.page';

function setup(login: () => unknown) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: AuthService, useValue: { login } }],
  });
  const fixture = TestBed.createComponent(LoginPage);
  fixture.detectChanges();
  return fixture;
}

describe('LoginPage', () => {
  it('shows the same generic message for any authentication failure', async () => {
    const fixture = setup(() => throwError(() => new HttpErrorResponse({ status: 401 })));
    const el: HTMLElement = fixture.nativeElement;
    (el.querySelector('#username') as HTMLInputElement).value = 'nobody';
    (el.querySelector('#username') as HTMLInputElement).dispatchEvent(new Event('input'));
    (el.querySelector('#password') as HTMLInputElement).value = 'wrong';
    (el.querySelector('#password') as HTMLInputElement).dispatchEvent(new Event('input'));
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(el.querySelector('[role=alert]')?.textContent).toContain('Credenziali non valide.');
  });

  it('does not call the server with an empty form', () => {
    let called = false;
    const fixture = setup(() => {
      called = true;
      return throwError(() => new Error('no'));
    });
    const el: HTMLElement = fixture.nativeElement;
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(called).toBe(false);
    expect(el.querySelector('[role=alert]')).not.toBeNull();
  });
});

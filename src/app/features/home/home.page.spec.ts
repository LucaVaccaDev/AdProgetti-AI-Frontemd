import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { HomePage } from './home.page';

function setup(permissions: string[]) {
  const user = signal({ id: 'u1', username: 'gm', displayName: 'Giuseppe Mattera', email: null, enabled: true, roles: ['ADMINISTRATOR'] });
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: AuthService, useValue: { user, hasPermission: (p: string) => permissions.includes(p) } },
    ],
  });
  const fixture = TestBed.createComponent(HomePage);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, http: TestBed.inject(HttpTestingController) };
}

describe('HomePage (Panoramica)', () => {
  it('greets the user by first name in the lilac header', () => {
    const { el } = setup([]);
    expect(el.querySelector('ui-hero h2')?.textContent).toMatch(/^(Buongiorno|Buon pomeriggio|Buonasera) Giuseppe\.$/);
  });

  it('shows empty states and no invented figures where the Hub has no data', () => {
    const { el } = setup([]);
    const stats = [...el.querySelectorAll('ui-stat')];
    expect(stats.map((s) => s.querySelector('.label')?.textContent)).toEqual(['Protocolli della settimana', 'Gare compatibili']);
    for (const s of stats) {
      expect(s.querySelector('.value')?.textContent).toBe('—');
      expect(s.textContent).toContain('Nessun dato disponibile');
    }
    expect(el.textContent).toContain('Nessuna gara da mostrare');
    expect(el.textContent).toContain('Nessun impegno in arrivo');
    expect(el.querySelector('ui-feasibility-ring')).toBeNull();
  });

  it('lists only the signed-in user as online, and says others are not available yet', () => {
    const { el } = setup([]);
    expect(el.querySelectorAll('.people li').length).toBe(1);
    expect(el.textContent).toContain('presenza sarà disponibile');
  });

  it('shows the next protocol time and the week strip', () => {
    const { el } = setup([]);
    expect(el.querySelector('ui-card ui-pill')?.textContent).toMatch(/^(14:30|18:30)$/);
    expect(el.querySelectorAll('ui-week-calendar .day').length).toBe(7);
  });

  it('hides the system row from users who may not read the system status', () => {
    expect(setup([]).el.querySelector('.system')).toBeNull();
  });

  it('shows the system row with honest states when the status cannot be read', () => {
    const { fixture, el, http } = setup(['SYSTEM_READ']);
    http.match(() => true).forEach((r) => r.error(new ProgressEvent('error')));
    fixture.detectChanges();
    const text = el.querySelector('.system')?.textContent ?? '';
    expect(text).toContain('Stato dello studio non disponibile');
    expect(text).toContain('Caselle email non collegate');
  });
});

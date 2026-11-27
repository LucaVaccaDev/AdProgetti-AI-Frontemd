import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { AdminPage } from './admin.page';

const user = (n: number, o: object = {}) => ({ id: `u${n}`, username: `user${n}`, displayName: `Utente ${n}`, email: null, enabled: true, roles: ['COLLABORATOR'], lastLoginAt: null, ...o });

function setup(permissions = ['USERS_MANAGE', 'SYSTEM_READ', 'SETTINGS_MANAGE', 'AI_USAGE_READ']) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { hasPermission: (p: string) => permissions.includes(p) } }],
  });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(AdminPage);
  fixture.detectChanges();
  return { http, fixture, el: fixture.nativeElement as HTMLElement };
}

describe('AdminPage', () => {
  it('shows only real data: users, no invented comparison, and says what is not available', async () => {
    const { http, fixture, el } = setup();
    http.expectOne('/api/admin/users').flush([user(1, { roles: ['ADMINISTRATOR'], lastLoginAt: new Date().toISOString() }), user(2, { enabled: false }), user(3)]);
    http.expectOne('/api/system/status').flush({ edgeConnected: true, edgeLastSeenAt: null, edgeVersion: '0.0.1', edgeServices: [{ name: 'nas', state: 'UP', detail: null }] });
    http.expectOne('/api/ai/models').flush({ available: false, updatedAt: null, data: null });
    http.expectOne('/api/ai/usage').flush({ available: true, updatedAt: 'x', data: { rows: [{ day: new Date().toLocaleDateString('sv-SE'), function: 'ANALYSIS', model: 'm', outcome: 'OK', count: 4, totalLatencyMs: 0, promptTokens: 0, completionTokens: 0 }] } });
    await fixture.whenStable();
    fixture.detectChanges();
    const text = el.textContent ?? '';
    expect(el.querySelectorAll('tbody tr').length).toBe(3);
    expect(text).toContain('Utenti attivi');
    expect(el.querySelector('ui-stat .value')?.textContent?.trim()).toBe('2');
    expect(text).toContain('Confronto non disponibile');
    expect(text).toContain('Oggi');
    expect(text).toContain('Mai');
    expect(text).toContain('Versione 0.0.1');
    expect(text).toContain('La ripartizione per persona non è ancora disponibile');
    expect([...el.querySelectorAll('[role=tab]')].map((x) => x.textContent?.trim())).toEqual(['Panoramica', 'Utenti e ruoli', 'Modelli AI', 'Quote AI online', 'NAS e percorsi', 'Scarto automatico gare', 'Carte intestate', 'Backup', 'Registro d’uso']);
  });

  it('with the Hub unreachable it shows dashes, not zeros', async () => {
    const { http, fixture, el } = setup();
    for (const url of ['/api/admin/users', '/api/system/status', '/api/ai/models', '/api/ai/usage']) {
      http.expectOne(url).flush({}, { status: 500, statusText: 'x' });
    }
    await fixture.whenStable();
    fixture.detectChanges();
    expect([...el.querySelectorAll('ui-stat .value')].map((x) => x.textContent?.trim())).toEqual(['—', '—', '—']);
  });

  it('hides the tabs the user may not open', () => {
    const { http, el } = setup(['SYSTEM_READ']);
    http.match(() => true);
    expect([...el.querySelectorAll('[role=tab]')].map((x) => x.textContent?.trim())).not.toContain('Utenti e ruoli');
  });

  it('tabs without a module say they are not available', async () => {
    const { http, fixture, el } = setup();
    http.match(() => true);
    [...el.querySelectorAll<HTMLElement>('[role=tab]')].find((x) => x.textContent?.includes('Backup'))!.click();
    fixture.detectChanges();
    expect(el.textContent).toContain('Non ancora disponibile');
  });
});

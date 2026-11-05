import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { JobsPage } from './jobs.page';

function setup(permissions: string[]) {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { hasPermission: (p: string) => permissions.includes(p) } }],
  });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(JobsPage);
  fixture.detectChanges();
  return { http, fixture, el: fixture.nativeElement as HTMLElement };
}

const data = {
  counts: { queued: 1, running: 0, succeededLast24h: 7, failedLast24h: 2 },
  recent: [
    { id: 'j1', type: 'SYSTEM_SELFCHECK', status: 'QUEUED', attempts: 0, maxAttempts: 1, createdAt: '2026-11-05T10:00:00Z', startedAt: null, finishedAt: null, errorCode: null, requestedBy: 'u', cancellable: true },
    { id: 'j2', type: 'PROTOCOL_RUN', status: 'FAILED', attempts: 3, maxAttempts: 3, createdAt: '2026-11-05T09:00:00Z', startedAt: null, finishedAt: '2026-11-05T09:05:00Z', errorCode: 'NAS_OFFLINE', requestedBy: 'scheduler', cancellable: false },
  ],
  schedules: [{ name: 'protocol-run', jobType: 'PROTOCOL_RUN', enabled: false, zone: 'Europe/Rome', times: ['14:30', '18:30'], lastSlot: null }],
};

describe('JobsPage', () => {
  it('says plainly when the studio has sent nothing', async () => {
    const { http, fixture, el } = setup(['SYSTEM_READ']);
    http.expectOne('/api/jobs').flush({ available: false, updatedAt: null, data: null });
    await fixture.whenStable();
    expect(el.textContent).toContain('Nessun dato disponibile');
    fixture.destroy();
  });

  it('shows real jobs and schedules, and an inactive schedule is not presented as active', async () => {
    const { http, fixture, el } = setup(['SYSTEM_READ']);
    http.expectOne('/api/jobs').flush({ available: true, updatedAt: '2026-11-05T10:00:00Z', data });
    await fixture.whenStable();
    expect(el.textContent).toContain('Controllo del sistema');
    expect(el.textContent).toContain('NAS_OFFLINE');
    expect(el.textContent).toContain('14:30 · 18:30');
    expect(el.textContent).toContain('Non ancora attiva');
    expect(el.textContent).toContain('7');
    fixture.destroy();
  });

  it('hides run and cancel controls without SETTINGS_MANAGE', async () => {
    const { http, fixture, el } = setup(['SYSTEM_READ']);
    http.expectOne('/api/jobs').flush({ available: true, updatedAt: '2026-11-05T10:00:00Z', data });
    await fixture.whenStable();
    expect(el.textContent).not.toContain('Esegui ora');
    expect(el.textContent).not.toContain('Annulla');
    fixture.destroy();
  });

  it('shows cancel only for jobs that can be cancelled, to who can manage', async () => {
    const { http, fixture, el } = setup(['SYSTEM_READ', 'SETTINGS_MANAGE']);
    http.expectOne('/api/jobs').flush({ available: true, updatedAt: '2026-11-05T10:00:00Z', data });
    await fixture.whenStable();
    expect(el.textContent).toContain('Esegui ora');
    expect(el.querySelectorAll('tbody button').length).toBe(1);
    fixture.destroy();
  });
});

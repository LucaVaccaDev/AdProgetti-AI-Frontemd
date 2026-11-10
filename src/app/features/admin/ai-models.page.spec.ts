import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { AiModelsPage, formatSize } from './ai-models.page';

function setup(permissions: string[]) {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { hasPermission: (p: string) => permissions.includes(p) } }],
  });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(AiModelsPage);
  fixture.detectChanges();
  return { http, fixture, el: fixture.nativeElement as HTMLElement };
}

describe('AiModelsPage', () => {
  it('says plainly when the studio has sent nothing', async () => {
    const { http, fixture, el } = setup(['SYSTEM_READ']);
    http.expectOne('/api/system/status').flush({ edgeConnected: true, edgeLastSeenAt: null, edgeVersion: null, edgeServices: [] });
    http.expectOne('/api/ai/models').flush({ available: false, updatedAt: null, data: null });
    await fixture.whenStable();
    http.verify();
    expect(el.textContent).toContain('Nessun dato disponibile');
  });

  it('shows real models and hides management controls without SETTINGS_MANAGE', async () => {
    const { http, fixture, el } = setup(['SYSTEM_READ']);
    http.expectOne('/api/system/status').flush({ edgeConnected: true, edgeLastSeenAt: null, edgeVersion: null, edgeServices: [] });
    http.expectOne('/api/ai/models').flush({
      available: true, updatedAt: '2026-11-05T10:00:00Z',
      data: { models: [{ name: 'qwen3:8b', sizeBytes: 5_200_000_000, memoryBytes: 6_000_000_000, loaded: true }], assignments: { CLASSIFICATION: 'qwen3:8b' } },
    });
    await fixture.whenStable();
    expect(el.textContent).toContain('qwen3:8b');
    expect(el.textContent).toContain('In memoria');
    expect(el.querySelector('select')).toBeNull();
    expect(el.textContent).not.toContain('Test rapido');
  });

  it('formats sizes', () => {
    expect(formatSize(5_200_000_000)).toBe('4.8 GB');
    expect(formatSize(300 * 1024 ** 2)).toBe('300 MB');
  });

  const tick = () => new Promise<void>((r) => setTimeout(r, 5));
  const status = (service: object | null) => ({ edgeConnected: true, edgeLastSeenAt: null, edgeVersion: null, edgeServices: service ? [service] : [] });

  it('explains plainly why the external AI is not usable yet', async () => {
    const { http, fixture, el } = setup(['SYSTEM_READ']);
    http.expectOne('/api/system/status').flush(status({ name: 'freellmapi', state: 'NOT_CONFIGURED', detail: 'NO_KEY' }));
    http.expectOne('/api/ai/models').flush({ available: false, updatedAt: null, data: null });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('FreeLLMAPI');
    expect(el.textContent).toContain('Non configurato');
    expect(el.textContent).toContain('Chiave non ancora inserita');
    expect(el.textContent).toContain('mai per email, commesse o documenti');
    expect(Array.from(el.querySelectorAll('button')).some((b) => b.textContent?.includes('Prova FreeLLMAPI'))).toBe(false);
  });

  it('lets the administrator test it and shows which model answered', async () => {
    const { http, fixture, el } = setup(['SYSTEM_READ', 'SETTINGS_MANAGE']);
    http.expectOne('/api/system/status').flush(status({ name: 'freellmapi', state: 'UP', detail: null }));
    http.expectOne('/api/ai/models').flush({ available: false, updatedAt: null, data: null });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('Collegato');
    (Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Prova FreeLLMAPI')) as HTMLButtonElement).click();
    http.expectOne('/api/ai/external/test').flush({ commandId: 'x1' });
    await tick();
    http.expectOne('/api/commands/x1').flush({ id: 'x1', type: 'ai.freellmapi.test', status: 'SUCCEEDED', errorCode: null,
      result: { ok: true, routedVia: 'groq/llama-3.3-70b', latencyMs: 1200, error: null } });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('groq/llama-3.3-70b');
    expect(el.textContent).toContain('Fonte: servizi AI esterni gratuiti');
  });

  it('reports a failed external test with a plain reason', async () => {
    const { http, fixture, el } = setup(['SYSTEM_READ', 'SETTINGS_MANAGE']);
    http.expectOne('/api/system/status').flush(status(null));
    http.expectOne('/api/ai/models').flush({ available: false, updatedAt: null, data: null });
    await fixture.whenStable();
    fixture.detectChanges();
    (Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Prova FreeLLMAPI')) as HTMLButtonElement).click();
    http.expectOne('/api/ai/external/test').flush({ commandId: 'x2' });
    await tick();
    http.expectOne('/api/commands/x2').flush({ id: 'x2', type: 'ai.freellmapi.test', status: 'SUCCEEDED', errorCode: null,
      result: { ok: false, routedVia: null, latencyMs: 30, error: 'PROVIDER_QUOTA' } });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('Quota gratuita dei provider esaurita');
  });
});

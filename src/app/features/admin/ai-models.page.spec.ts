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
    http.expectOne('/api/ai/models').flush({ available: false, updatedAt: null, data: null });
    await fixture.whenStable();
    http.verify();
    expect(el.textContent).toContain('Nessun dato disponibile');
  });

  it('shows real models and hides management controls without SETTINGS_MANAGE', async () => {
    const { http, fixture, el } = setup(['SYSTEM_READ']);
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
});

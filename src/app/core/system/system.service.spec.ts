import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SystemService, describeFailure } from './system.service';

describe('SystemService', () => {
  let http: HttpTestingController;
  let svc: SystemService;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    svc = TestBed.inject(SystemService);
  });
  afterEach(() => { vi.useRealTimers(); http.verify(); });

  it('polls a command until it reaches a final state', () => {
    const seen: string[] = [];
    svc.await('c1', 1000).subscribe((c) => seen.push(c.status));
    vi.advanceTimersByTime(0);
    http.expectOne('/api/commands/c1').flush({ id: 'c1', status: 'SENT', result: null, errorCode: null });
    expect(seen).toEqual([]);
    vi.advanceTimersByTime(1000);
    http.expectOne('/api/commands/c1').flush({ id: 'c1', status: 'SUCCEEDED', result: { ok: true }, errorCode: null });
    expect(seen).toEqual(['SUCCEEDED']);
    vi.advanceTimersByTime(5000);
    http.expectNone('/api/commands/c1');
  });

  it('maps failures to Italian messages without leaking codes', () => {
    const base = { id: 'x', type: 't', result: null };
    expect(describeFailure({ ...base, status: 'FAILED', errorCode: 'MODEL_NOT_INSTALLED' })).toContain('non è installato');
    expect(describeFailure({ ...base, status: 'EXPIRED', errorCode: null })).toContain('non ha risposto');
    expect(describeFailure({ ...base, status: 'FAILED', errorCode: 'SOMETHING_NEW' })).toBe('Operazione non riuscita.');
  });
});

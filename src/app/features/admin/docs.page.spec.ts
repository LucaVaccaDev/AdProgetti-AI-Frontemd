import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { DocsPage } from './docs.page';

const tick = () => new Promise<void>((r) => setTimeout(r, 5));

const stats = { documents: 12, indexed: 9, noText: 2, failed: 1, duplicates: 0, tooLarge: 0, chunks: 340, lastRunAt: '2026-11-10T10:00:00Z', lastRunStatus: 'PARTIAL' };

function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(DocsPage);
  fixture.detectChanges();
  return { http, fixture, el: fixture.nativeElement as HTMLElement };
}

async function answerSearch(http: HttpTestingController, fixture: { whenStable(): Promise<unknown>; detectChanges(): void }, id: string, body: unknown, query: string, status = 'SUCCEEDED', errorCode: string | null = null) {
  const req = http.expectOne('/api/docs/search');
  expect(req.request.body.query).toBe(query);
  req.flush({ commandId: id });
  await tick();
  http.expectOne(`/api/commands/${id}`).flush({ id, type: 'docs.search', status, result: body, errorCode });
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('DocsPage', () => {
  it('shows the state of the index with plain labels', async () => {
    const { http, fixture, el } = setup();
    await answerSearch(http, fixture, 'a1', { hits: [], semantic: true, stats }, '');
    expect(el.textContent).toContain('Senza testo (scansioni)');
    expect(el.textContent).toContain('340');
    expect(el.textContent).toContain('Parziale');
    expect(el.textContent).toContain('2 minuti');
  });

  it('searches and shows paths and excerpts as plain text, never as HTML', async () => {
    const { http, fixture, el } = setup();
    await answerSearch(http, fixture, 'a1', { hits: [], semantic: true, stats }, '');
    const input = el.querySelector('input[type=search]') as HTMLInputElement;
    input.value = 'copriferro';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await answerSearch(http, fixture, 'a2', {
      semantic: true, stats,
      hits: [
        { path: 'gare:/GARE 2025/<b>x</b>.pdf', pageFrom: 2, pageTo: 3, snippet: '<img src=x onerror=alert(1)> copriferro minimo', score: 0.87 },
        { path: 'gare:/GARE 2025/y.pdf', pageFrom: 5, pageTo: 5, snippet: 'altro testo', score: 0.5 },
      ],
    }, 'copriferro');
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('.hits b')).toBeNull();
    expect(el.textContent).toContain('<img src=x onerror=alert(1)> copriferro minimo');
    expect(el.textContent).toContain('Pagine 2–3');
    expect(el.textContent).toContain('Pagina 5');
    expect(el.textContent).toContain('87%');
  });

  it('says so when only the word search ran, and when there is nothing', async () => {
    const { http, fixture, el } = setup();
    await answerSearch(http, fixture, 'a1', { hits: [], semantic: true, stats }, '');
    const input = el.querySelector('input[type=search]') as HTMLInputElement;
    input.value = 'xyz';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await answerSearch(http, fixture, 'a2', { hits: [], semantic: false, stats }, 'xyz');
    expect(el.textContent).toContain('sole parole');
    expect(el.textContent).toContain('Nessun risultato');
    expect(el.textContent).not.toContain('Pertinenza');
  });

  it('says plainly when the studio is not connected', async () => {
    const { http, fixture, el } = setup();
    await answerSearch(http, fixture, 'a1', null, '', 'EXPIRED');
    expect(el.textContent).toContain('non collegato');
  });

  it('starts the indexing job and tells the administrator', async () => {
    const { http, fixture, el } = setup();
    await answerSearch(http, fixture, 'a1', { hits: [], semantic: true, stats }, '');
    (Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Aggiorna indice')) as HTMLButtonElement).click();
    const run = http.expectOne('/api/jobs/run');
    expect(run.request.body).toEqual({ type: 'INDEX_NAS' });
    run.flush({ commandId: 'j1' });
    await tick();
    http.expectOne('/api/commands/j1').flush({ id: 'j1', type: 'jobs.run', status: 'SUCCEEDED', result: { jobId: 'x', created: true }, errorCode: null });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('Indicizzazione avviata');
    await tick();
    http.expectOne('/api/jobs').flush({ available: true, updatedAt: null, data: { counts: {}, recent: [{ id: 'x', type: 'INDEX_NAS', status: 'RUNNING' }], schedules: [] } });
  });
});

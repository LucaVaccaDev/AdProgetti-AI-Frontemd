import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { ReferenzePage } from './referenze.page';

const tick = () => new Promise<void>((r) => setTimeout(r, 5));

const item = (over: Record<string, unknown> = {}) => ({
  id: 1, cig: '83974903F8', place: 'Comune Alfa (XX)', periodText: '09/2020-12/2020', periodFrom: '2020-09-01',
  periodTo: '2020-12-31', object: 'Progetto esecutivo scuola', client: 'Comune Alfa', role: 'Capogruppo 90%',
  sharePercent: 90, status: 'DA_APPROVARE', issues: [], amounts: [{ workId: 'E.08', category: 'I/d', amount: 1000000 }],
  totalAmount: 1000000, ...over,
});
const counts = { daApprovare: 1, daVerificare: 1, approvata: 0, scartata: 0 };

function setup() {
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(ReferenzePage);
  fixture.detectChanges();
  return { http, fixture, el: fixture.nativeElement as HTMLElement };
}

async function answer(http: HttpTestingController, fixture: { whenStable(): Promise<unknown>; detectChanges(): void },
  match: (r: { method: string; url: string }) => boolean, id: string, body: unknown, status = 'SUCCEEDED', errorCode: string | null = null) {
  const req = http.expectOne((r) => match(r));
  req.flush({ commandId: id });
  await tick();
  http.expectOne(`/api/commands/${id}`).flush({ id, type: 'references.list', status, result: body, errorCode });
  await fixture.whenStable();
  fixture.detectChanges();
}

const isList = (r: { method: string; url: string }) => r.method === 'GET' && r.url === '/api/references';
const isDecision = (r: { method: string; url: string }) => r.method === 'PUT' && r.url.endsWith('/decision');

describe('ReferenzePage', () => {
  it('lists references with amounts per work id, counters and the issues in words, as plain text', async () => {
    const { http, fixture, el } = setup();
    await answer(http, fixture, isList, 'c1', {
      total: 2, counts,
      items: [item({ object: '<img src=x onerror=alert(1)> scuola' }),
        item({ id: 2, status: 'DA_VERIFICARE', issues: ['PERIODO_NON_LEGGIBILE', 'XYZ'], amounts: [] , totalAmount: 0 })],
    });
    expect(el.querySelector('img')).toBeNull();
    expect(el.textContent).toContain('<img src=x onerror=alert(1)> scuola');
    expect(el.textContent).toContain('E.08');
    expect(el.textContent).toContain('quota 90%');
    expect(el.textContent).toContain('Periodo non leggibile nell’Excel');
    expect(el.textContent).toContain('Dato da controllare'); // unknown code: never shown raw
    expect(el.textContent).toContain('Da approvare · 1');
    expect(el.textContent).toContain('Da verificare · 1');
  });

  it('approving sends the decision and then reloads the list from the Edge', async () => {
    const { http, fixture, el } = setup();
    await answer(http, fixture, isList, 'c1', { total: 1, counts, items: [item()] });
    const approve = [...el.querySelectorAll<HTMLButtonElement>('.actions button')].find((b) => b.textContent?.trim() === 'Approva')!;
    approve.click();
    const put = http.expectOne((r) => isDecision(r));
    expect(put.request.url).toBe('/api/references/1/decision');
    expect(put.request.body).toEqual({ decision: 'APPROVATA' });
    put.flush({ commandId: 'c2' });
    await tick();
    http.expectOne('/api/commands/c2').flush({ id: 'c2', type: 'references.decide', status: 'SUCCEEDED', errorCode: null,
      result: { total: 1, counts, items: [item({ status: 'APPROVATA' })] } });
    await fixture.whenStable();
    // the list is read again: nothing is changed on a guess
    await answer(http, fixture, isList, 'c3', { total: 1, counts: { ...counts, daApprovare: 0, approvata: 1 }, items: [item({ status: 'APPROVATA' })] });
    expect(el.textContent).toContain('Approvata');
    expect(el.textContent).toContain('Approvate · 1');
    expect([...el.querySelectorAll('.actions button')].map((b) => b.textContent?.trim())).toEqual(['Riapri']);
  });

  it('a reference with unreadable data can only be discarded', async () => {
    const { http, fixture, el } = setup();
    await answer(http, fixture, isList, 'c1', { total: 1, counts, items: [item({ status: 'DA_VERIFICARE', issues: ['NESSUN_IMPORTO'] })] });
    expect([...el.querySelectorAll('.actions button')].map((b) => b.textContent?.trim())).toEqual(['Scarta']);
  });

  it('says in words when the Edge refuses, and when the studio does not answer', async () => {
    const { http, fixture, el } = setup();
    await answer(http, fixture, isList, 'c1', { total: 1, counts, items: [item()] });
    (el.querySelector('.actions .btn-primary') as HTMLButtonElement).click();
    http.expectOne((r) => isDecision(r)).flush({ commandId: 'c2' });
    await tick();
    http.expectOne('/api/commands/c2').flush({ id: 'c2', type: 'references.decide', status: 'FAILED', result: null, errorCode: 'NOT_APPROVABLE' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('Questa referenza non si può approvare');
    expect(el.textContent).toContain('Progetto esecutivo scuola'); // the list stays as it was
  });

  it('shows the Edge being offline instead of an empty archive', async () => {
    const { http, fixture, el } = setup();
    await answer(http, fixture, isList, 'c1', null, 'EXPIRED');
    expect(el.textContent).toContain('Lo studio non ha risposto in tempo');
  });
});

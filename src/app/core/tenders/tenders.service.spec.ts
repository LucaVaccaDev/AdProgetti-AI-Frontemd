import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { TendersService, toTender } from './tenders.service';
import { TendersStore } from './tenders.store';

const dto = (o: object = {}) => ({
  id: '756813-2026', source: 'TED', title: 'Servizi di progettazione', buyer: 'Comune di Monza', amount: 4919384, currency: 'EUR',
  deadline: '2026-12-04T22:59:00Z', published: '2026-11-02', procedure: 'open', cpv: ['71200000'], place: 'MONZA', lots: 1,
  url: 'https://ted.europa.eu/it/notice/-/detail/756813-2026', ...o,
});

describe('toTender', () => {
  const now = new Date('2026-11-11T10:00:00Z');

  it('marks an estimated percentage and never turns it into a requirement for a partner', () => {
    const t = toTender(dto({ feasibility: { percent: 63, rtp: false, provisional: true, rtpRequirement: null, estimated: true } }), now);
    expect(t.feasibility).toEqual({ percent: 63 });
    expect(t.feasibilityEstimated).toBe(true);
    expect(toTender(dto({ feasibility: { percent: 80, rtp: false, provisional: false, rtpRequirement: null } }), now).feasibilityEstimated).toBeUndefined();
  });

  it('maps a notice: procedure label, local deadline, nothing invented about feasibility', () => {
    const t = toTender(dto(), now);
    expect(t).toMatchObject({ id: '756813-2026', typeLabel: 'Procedura aperta', category: 'TO_VERIFY', entity: 'Comune di Monza', amount: 4919384, deadline: '2026-12-04' });
    expect(t.feasibility).toEqual({ percent: null });
  });

  it('carries the kind of notice from the Edge and nothing when it says nothing', () => {
    expect(toTender(dto({ noticeKind: 'MANIFESTAZIONE_INTERESSE' }), now).noticeKind).toBe('MANIFESTAZIONE_INTERESSE');
    expect(toTender(dto(), now).noticeKind).toBeUndefined();
    expect(toTender(dto({ hintUrl: 'https://gare.provincia.fr.it' }), now).hintUrl).toBe('https://gare.provincia.fr.it');
    expect(toTender(dto(), now).hintUrl).toBeUndefined();
  });

  it('takes the percentage, the partner flag and the provisional mark from the Edge, nothing else', () => {
    const t = toTender(dto({ feasibility: { percent: 67, rtp: true, provisional: true, rtpRequirement: 'E.20' } }), now);
    expect(t.feasibility).toEqual({ percent: 67, rtpRequired: true });
    expect(t.rtpRequirement).toBe('E.20');
    expect(t.feasibilityProvisional).toBe(true);
    const clean = toTender(dto({ feasibility: { percent: 90, rtp: false, provisional: false, rtpRequirement: null } }), now);
    expect(clean.feasibility).toEqual({ percent: 90 });
    expect(clean.rtpRequirement).toBeUndefined();
    expect(clean.feasibilityProvisional).toBeUndefined();
    expect(toTender(dto({ feasibility: { percent: null, rtp: false, provisional: false, rtpRequirement: null } }), now).feasibility)
      .toEqual({ percent: null });
  });

  it('carries CIG and CUP when the Edge read them, and nothing when it did not', () => {
    expect(toTender(dto({ cig: '1111111111, 2222222222', cup: 'J81B21000340001' }), now)).toMatchObject({ cig: '1111111111, 2222222222', cup: 'J81B21000340001' });
    const none = toTender(dto({ cig: null, cup: null }), now);
    expect(none.cig).toBeUndefined();
    expect(none.cup).toBeUndefined();
  });

  it('carries where the documents stand, and nothing when the Edge says nothing', () => {
    expect(toTender(dto(), now).documents).toBeUndefined();
    const files = [{ id: 'a1', name: 'Disciplinare.pdf', size: 1000, origin: 'SCARICATO' }];
    expect(toTender(dto({ docState: 'DISPONIBILE', docs: files, analysis: 'ANALIZZATA' }), now).documents)
      .toEqual({ state: 'AVAILABLE', files, analysis: 'ANALIZZATA' });
    expect(toTender(dto({ docState: 'TROPPO_GRANDE' }), now).documents).toEqual({ state: 'TOO_LARGE', files: [], analysis: null });
    expect(toTender(dto({ docState: 'DA_CARICARE' }), now).documents?.state).toBe('TO_UPLOAD');
  });

  it('labels a close deadline as "Tempo stretto"', () => {
    expect(toTender(dto({ deadline: '2026-11-16T10:00:00Z' }), now).typeLabel).toBe('Tempo stretto · 5 gg');
  });

  it('shows the label of Europaconcorsi as it is and keeps the portal link', () => {
    const t = toTender(dto({ source: 'EUROPACONCORSI', procedure: 'Appalto integrato', currency: null, amount: null, url: 'https://x.tuttogare.it/gare/1' }), now);
    expect(t.typeLabel).toBe('Appalto integrato');
    expect(t).toMatchObject({ source: 'EUROPACONCORSI', url: 'https://x.tuttogare.it/gare/1', amount: null });
  });

  it('hides amounts in a currency other than euro and fills missing entity and procedure', () => {
    const t = toTender(dto({ currency: 'PLN', buyer: null, procedure: null }), now);
    expect(t.amount).toBeNull();
    expect(t.entity).toBe('Ente non indicato');
    expect(t.typeLabel).toBe('Procedura UE');
  });
});

describe('TendersService', () => {
  function setup() {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    return { http: TestBed.inject(HttpTestingController), service: TestBed.inject(TendersService), store: TestBed.inject(TendersStore) };
  }

  it('fills the store from the Hub projection', () => {
    const { http, service, store } = setup();
    service.load().subscribe();
    http.expectOne('/api/tenders').flush({ available: true, updatedAt: 'x', data: { total: 1, sources: [{ name: 'TED', syncedAt: '2026-11-11T05:30:00Z', status: 'OK', errorCode: null, open: 1 }], tenders: [dto()] } });
    expect(store.available()).toBe(true);
    expect(store.tenders().length).toBe(1);
    expect(store.sources()).toEqual([{ name: 'TED', syncedAt: '2026-11-11T05:30:00Z', status: 'OK', errorCode: null, open: 1 }]);
    expect(store.summary()?.inAnalysis).toBeNull();
  });

  it('stays empty when the Edge has reported nothing', () => {
    const { http, service, store } = setup();
    service.load().subscribe();
    http.expectOne('/api/tenders').flush({ available: false, updatedAt: null, data: null });
    expect(store.available()).toBe(false);
    expect(store.tenders()).toEqual([]);
  });

  it('stays empty on 403 or a network error', () => {
    const { http, service, store } = setup();
    let ok: boolean | undefined;
    service.load().subscribe((r) => (ok = r));
    http.expectOne('/api/tenders').flush({}, { status: 403, statusText: 'Forbidden' });
    expect(ok).toBe(false);
    expect(store.available()).toBe(false);
  });
  it('keeps the decision of the Hub on the tender and shows it only after the Hub confirms', () => {
    const { http, service, store } = setup();
    service.load().subscribe();
    http.expectOne('/api/tenders').flush({ available: true, updatedAt: 'x', data: { total: 1, sources: [], tenders: [dto({ decision: { value: 'REJECTED', by: 'mario', at: 'x' } })] } });
    expect(store.tenders()[0].decision?.value).toBe('REJECTED');
    service.clear('756813-2026').subscribe();
    const del = http.expectOne('/api/tenders/756813-2026/decision');
    expect(del.request.method).toBe('DELETE');
    expect(store.tenders()[0].decision?.value).toBe('REJECTED');
    del.flush(null);
    expect(store.tenders()[0].decision).toBeUndefined();
  });

  it('does not touch the list when the Hub refuses', () => {
    const { http, service, store } = setup();
    service.load().subscribe();
    http.expectOne('/api/tenders').flush({ available: true, updatedAt: 'x', data: { total: 1, sources: [], tenders: [dto()] } });
    let failed = false;
    service.decide('756813-2026', 'ACCEPTED').subscribe({ error: () => (failed = true) });
    http.expectOne('/api/tenders/756813-2026/decision').flush({}, { status: 403, statusText: 'Forbidden' });
    expect(failed).toBe(true);
    expect(store.tenders()[0].decision).toBeUndefined();
  });
});

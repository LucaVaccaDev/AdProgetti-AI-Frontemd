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

  it('maps a notice: procedure label, local deadline, nothing invented about feasibility', () => {
    const t = toTender(dto(), now);
    expect(t).toMatchObject({ id: '756813-2026', typeLabel: 'Procedura aperta', category: 'TO_VERIFY', entity: 'Comune di Monza', amount: 4919384, deadline: '2026-12-04' });
    expect(t.feasibility).toEqual({ percent: null });
    expect(t.historicalProbability).toBeNull();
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
});

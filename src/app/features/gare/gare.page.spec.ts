import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { TendersStore } from '../../core/tenders/tenders.store';
import { PageContext } from '../../core/ui/page-context';
import { Tender } from '../../core/ui/ui';
import { devRoutes } from '../../app.routes';
import { GarePage } from './gare.page';

const t = (id: string, o: Partial<Tender>): Tender => ({
  id, typeLabel: 'OEPV', integrated: false, category: 'COMPATIBLE', title: `Gara ${id}`, entity: 'Ente', amount: 100000, deadline: '2026-12-01',
  workIds: [], feasibility: { percent: 90 }, historicalProbability: null, ...o,
});

function setup() {
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
  const fixture = TestBed.createComponent(GarePage);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, store: TestBed.inject(TendersStore) };
}

describe('GarePage', () => {
  it('without tender data shows honest empty states, no cards, no counts and no invented numbers', () => {
    const { el } = setup();
    expect(TestBed.inject(PageContext).title()).toBe('Gare');
    expect(TestBed.inject(PageContext).subtitle()).toBe('Nessun dato disponibile');
    expect(el.querySelector('ui-tender-card')).toBeNull();
    expect(el.textContent).toContain('Nessuna gara da mostrare');
    expect([...el.querySelectorAll('[role=tab]')].map((x) => x.textContent?.trim())).toEqual(['Tutte', 'Compatibili', 'Da verificare', 'Appalti integrati', 'Scartate']);
    expect([...el.querySelectorAll('.status small')].map((x) => x.textContent?.trim())).toEqual(['—', '—', '—', '—', '—']);
    expect(el.textContent).toContain('Nessuna ricerca disponibile');
  });

  it('the new-tender and filter buttons are disabled until the module exists', () => {
    const { el } = setup();
    const labels = [...el.querySelectorAll<HTMLButtonElement>('.bar-actions button')];
    expect(labels.map((b) => b.disabled)).toEqual([true, true]);
    expect(labels.map((b) => b.textContent?.trim())).toEqual(['Filtri', 'Inserisci gara']);
  });

  it('with tender data shows cards, counts per filter, and filters the grid', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(GarePage);
    const store = TestBed.inject(TendersStore);
    store.available.set(true);
    store.tenders.set([t('1', {}), t('2', { category: 'TO_VERIFY' }), t('3', { integrated: true, feasibility: { percent: null, reported: true } }), t('4', { category: 'DISCARDED' })]);
    store.summary.set({ foundToday: 14, inAnalysis: 6, inPreparation: 3, submitted: 5, clarification: 1, night: { publicationsAnalyzed: 2340, passedPrefilter: 14, compatible: 6, manualDocuments: 1 } });
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelectorAll('ui-tender-card').length).toBe(4);
    expect([...el.querySelectorAll('[role=tab]')].map((x) => x.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['Tutte · 4', 'Compatibili · 2', 'Da verificare · 1', 'Appalti integrati · 1', 'Scartate · 1']);
    (el.querySelectorAll('[role=tab]')[3] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelectorAll('ui-tender-card').length).toBe(1);
    expect(TestBed.inject(PageContext).subtitle()).toBe('2 compatibili · 4 gare aperte · 14 individuate oggi');
    expect([...el.querySelectorAll('.status small')].map((x) => x.textContent?.trim())).toEqual(['14', '6', '3', '5', '1']);
    expect(el.textContent).toContain('Analizzate 2340 pubblicazioni');
    expect(el.textContent).toContain('1 gara richiede documenti da caricare a mano');
  });
});

describe('development-only routes', () => {
  it('the sample page /design is routed only in development', () => {
    expect(devRoutes(true).map((r) => r.path)).toEqual(['design', 'design/gara']);
    expect(devRoutes(false)).toEqual([]);
  });
  it('lists each source with its open tenders and says in words when one failed', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(GarePage);
    const store = TestBed.inject(TendersStore);
    store.available.set(true);
    store.sources.set([
      { name: 'TED', syncedAt: '2026-11-11T05:30:00Z', status: 'OK', errorCode: null, open: 60 },
      { name: 'EUROPACONCORSI', syncedAt: null, status: 'FAILED', errorCode: 'EC_LOGIN_FAILED', open: 0 },
    ]);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('60 gare aperte trovate');
    expect(text).toContain('TED: 60 aperte');
    expect(text).toContain('Europaconcorsi: 0 aperte. L’ultimo aggiornamento non è riuscito (accesso rifiutato).');
  });
  it('draws the list in groups of 24, shows how many remain and reorders by recent insertion', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(GarePage);
    const store = TestBed.inject(TendersStore);
    store.available.set(true);
    store.tenders.set(Array.from({ length: 60 }, (_, i) => t(`t${i}`, { category: 'TO_VERIFY', publishedOn: `2026-10-${String((i % 28) + 1).padStart(2, '0')}` })));
    store.summary.set({ foundToday: 0, inAnalysis: null, inPreparation: null, submitted: null, clarification: null, night: null });
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelectorAll('ui-tender-card').length).toBe(24);
    const more = [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes('Mostra altre'))!;
    expect(more.textContent).toContain('(36)');
    more.click();
    fixture.detectChanges();
    expect(el.querySelectorAll('ui-tender-card').length).toBe(48);
    const select = el.querySelector<HTMLSelectElement>('select')!;
    select.value = 'recent';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(el.querySelectorAll('ui-tender-card').length).toBe(24); // changing the order starts again from the first group
    expect(el.querySelector('ui-tender-card')?.textContent).toContain('Gara t27'); // published on 28 October, the latest
  });
});

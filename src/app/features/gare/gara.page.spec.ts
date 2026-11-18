import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { TendersStore } from '../../core/tenders/tenders.store';
import { PageContext } from '../../core/ui/page-context';
import { Tender } from '../../core/ui/tender.models';
import { SAMPLE_DETAIL } from '../design/sample-detail';
import { GaraPage } from './gara.page';

function setup(id: string) {
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id })) } }] });
  return TestBed;
}

const LISTED: Tender = {
  id: 'ted-1',
  typeLabel: 'OEPV',
  integrated: false,
  category: 'TO_VERIFY',
  title: 'Servizi di ingegneria per la scuola',
  entity: 'Comune di Prova',
  amount: 250000,
  deadline: '2026-12-10',
  workIds: ['E.08'],
  feasibility: { percent: null },
  historicalProbability: null,
  amountBand: 'IN_FASCIA',
  url: 'https://portale.example/avviso/1',
  source: 'TED',
  publishedOn: '2026-11-02',
  documents: { state: 'TO_UPLOAD', files: [], analysis: null },
};

describe('GaraPage', () => {
  it('builds the sheet from the listed tender, with honest gaps, the notice link and the upload button', () => {
    setup('ted-1');
    TestBed.inject(TendersStore).tenders.set([LISTED]);
    const f = TestBed.createComponent(GaraPage);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.textContent).not.toContain('Gara non disponibile');
    expect(el.querySelector('ui-hero h2')?.textContent).toContain('Servizi di ingegneria per la scuola');
    expect(TestBed.inject(PageContext).subtitle()).toBe('Gare › Comune di Prova');
    expect(el.textContent).toContain('10/12/2026');
    expect(el.textContent).toContain('€ 250.000');
    expect(el.textContent).toContain('non ancora calcolata');
    expect(el.textContent).toContain('Disciplinare non scaricato');
    expect(el.textContent).toContain('Carica disciplinare');
    const link = el.querySelector<HTMLAnchorElement>('a[href^="https://portale.example"]');
    expect(link?.rel).toContain('noopener');
  });

  it('for a call for expressions of interest the sheet says there is no calculation and shows no probability', () => {
    setup('ted-1');
    TestBed.inject(TendersStore).tenders.set([{ ...LISTED, noticeKind: 'MANIFESTAZIONE_INTERESSE' }]);
    const f = TestBed.createComponent(GaraPage);
    f.detectChanges();
    const text = (f.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('nessuna percentuale e nessuna probabilità');
    expect(text).not.toContain('Probabilità storica');
    expect(text).not.toContain('non ancora calcolata');
  });

  it('never links an address that is not plain https', () => {
    setup('ted-1');
    TestBed.inject(TendersStore).tenders.set([{ ...LISTED, url: 'javascript:alert(1)' }]);
    const f = TestBed.createComponent(GaraPage);
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).querySelector('a[href^="javascript"]')).toBeNull();
    expect((f.nativeElement as HTMLElement).textContent).not.toContain('Apri l’avviso originale');
  });

  it('loads the list when the page is opened directly', () => {
    setup('ted-1');
    const f = TestBed.createComponent(GaraPage);
    f.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('/api/tenders');
  });

  it('without tender data says the tender is not available and shows no figure', () => {
    setup('xyz');
    const f = TestBed.createComponent(GaraPage);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.textContent).toContain('Gara non disponibile');
    expect(el.textContent).toContain('Torna alle gare');
    expect(el.querySelector('app-tender-detail-view')).toBeNull();
    expect(TestBed.inject(PageContext).subtitle()).toBe('Gare');
  });

  it('with the sheet shows breadcrumb, tags, criticalities with sources, the not-downloadable notice and the right column', () => {
    setup('sample');
    TestBed.inject(TendersStore).details.set({ sample: SAMPLE_DETAIL });
    const f = TestBed.createComponent(GaraPage);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(TestBed.inject(PageContext).subtitle()).toBe('Gare › Ente di prova');
    expect(el.querySelector('ui-hero h2')?.textContent).toContain('PFTE e DL');
    expect([...el.querySelectorAll('ui-hero ui-pill')].map((p) => p.textContent?.trim())).toEqual(['OEPV', 'CIG XXXXXXXXXX', 'Scade 28/11 · ore 12:00']);
    expect(el.textContent).toContain('Tecnica 80 / Economica 20');
    expect([...el.querySelectorAll('[role=tab]')].map((t) => t.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['Riepilogo', 'Criticità · 4', 'Requisiti', 'Punteggio', 'Offerta tecnica', 'Amministrativa', 'Invio']);
    expect(el.querySelectorAll('ui-criticality-row').length).toBe(4);
    expect(el.textContent).toContain('Analizzati 38 documenti · 1 non scaricabile');
    expect(el.querySelector('ui-notice')?.textContent).toContain('relazione geologica');
    // AI-dependent actions stay disabled until they exist
    expect([...el.querySelectorAll<HTMLButtonElement>('button[uiButton]')].every((b) => b.disabled)).toBe(true);
    // right column
    expect(el.querySelector('ui-score-ring b')?.textContent).toBe('74,2');
    expect(el.textContent).toContain('Ribasso 22% · equilibrio al 24%');
    expect(el.querySelector('ui-pill[tone=high]')?.textContent?.trim()).toBeDefined();
    expect(el.textContent).toContain('evita');
    expect(el.textContent).toContain('1 mancante');
    expect(el.textContent).toContain('mancano € 102.000');
  });

  it('other tabs say they are not connected yet', () => {
    setup('sample');
    TestBed.inject(TendersStore).details.set({ sample: SAMPLE_DETAIL });
    const f = TestBed.createComponent(GaraPage);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    (el.querySelectorAll('[role=tab]')[2] as HTMLButtonElement).click();
    f.detectChanges();
    expect(el.querySelector('ui-card h2')?.textContent).toBe('Requisiti');
    expect(el.textContent).toContain('Release 5');
  });

  it('without a score estimate the column says so instead of inventing one', () => {
    setup('s2');
    TestBed.inject(TendersStore).details.set({ s2: { ...SAMPLE_DETAIL, id: 's2', score: null, requirements: [], missingDocuments: [], criticalities: [] } });
    const f = TestBed.createComponent(GaraPage);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelector('ui-score-ring')).toBeNull();
    expect(el.textContent).toContain('Nessuna stima disponibile');
    expect(el.textContent).toContain('Verifica dei requisiti non ancora disponibile');
    expect(el.textContent).toContain('Nessuna criticità individuata');
  });
});

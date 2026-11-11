import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { TendersStore } from '../../core/tenders/tenders.store';
import { PageContext } from '../../core/ui/page-context';
import { SAMPLE_DETAIL } from '../design/sample-detail';
import { GaraPage } from './gara.page';

function setup(id: string) {
  TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id })) } }] });
  return TestBed;
}

describe('GaraPage', () => {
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

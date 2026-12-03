import { authoritySite, institutionalSite, isThirdPartySite } from '../../core/ui/tender.models';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TendersStore } from '../../core/tenders/tenders.store';
import { PageContext } from '../../core/ui/page-context';
import { Tender } from '../../core/ui/ui';
import { devRoutes } from '../../app.routes';
import { AuthService } from '../../core/auth/auth.service';
import { GarePage } from './gare.page';

const t = (id: string, o: Partial<Tender>): Tender => ({
  id, typeLabel: 'OEPV', integrated: false, category: 'COMPATIBLE', title: `Gara ${id}`, entity: 'Ente', amount: 100000, deadline: '2026-12-01',
  workIds: [], feasibility: { percent: 90 }, ...o,
});

function setup() {
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
  const fixture = TestBed.createComponent(GarePage);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, store: TestBed.inject(TendersStore) };
}

describe('GarePage', () => {
  it('shows the link to the references only to who can approve them (TENDERS_ALL)', () => {
    for (const [allowed, expected] of [[true, 1], [false, 0]] as const) {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
          { provide: AuthService, useValue: { hasPermission: (p: string) => allowed && p === 'TENDERS_ALL' } }],
      });
      const fixture = TestBed.createComponent(GarePage);
      fixture.detectChanges();
      const links = [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>('a[href="/gare/referenze"]')];
      expect(links.length).toBe(expected);
    }
  });

  it('without tender data shows honest empty states, no cards, no counts and no invented numbers', () => {
    const { el } = setup();
    expect(TestBed.inject(PageContext).title()).toBe('Gare');
    expect(TestBed.inject(PageContext).subtitle()).toBe('Nessun dato disponibile');
    expect(el.querySelector('ui-tender-card')).toBeNull();
    expect(el.textContent).toContain('Nessuna gara da mostrare');
    expect([...el.querySelectorAll('[role=tab]')].map((x) => x.textContent?.trim())).toEqual(['Tutte', 'Compatibili', 'Accettate', 'Da verificare', 'Da caricare', 'Appalti integrati', 'Manifestazioni d’interesse', 'Scartate', 'Escluse']);
    expect([...el.querySelectorAll('.status small')].map((x) => x.textContent?.trim())).toEqual(['—', '—', '—', '—', '—']);
    expect(el.textContent).toContain('Nessuna ricerca disponibile');
  });

  it('the new-tender and filter buttons are disabled until the module exists', () => {
    const { el } = setup();
    const labels = [...el.querySelectorAll<HTMLButtonElement>('.bar-actions button')];
    expect(labels.map((b) => b.disabled)).toEqual([true, true, false]); // the search works
    expect(labels.map((b) => b.textContent?.trim())).toEqual(['Filtri', 'Inserisci gara', 'Cerca']);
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
    expect(el.querySelectorAll('ui-tender-card').length).toBe(3); // the discarded one is not in "Tutte"
    expect([...el.querySelectorAll('[role=tab]')].map((x) => x.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['Tutte · 3', 'Compatibili · 2', 'Accettate · 0', 'Da verificare · 1', 'Da caricare · 0', 'Appalti integrati · 1', 'Manifestazioni d’interesse · 0', 'Scartate · 1', 'Escluse · 0']);
    (el.querySelectorAll('[role=tab]')[5] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelectorAll('ui-tender-card').length).toBe(1);
    expect(TestBed.inject(PageContext).subtitle()).toBe('2 compatibili · 3 gare aperte · 14 individuate oggi');
    expect([...el.querySelectorAll('.status small')].map((x) => x.textContent?.trim())).toEqual(['14', '6', '3', '5', '1']);
    expect(el.textContent).toContain('Analizzate 2340 pubblicazioni');
    expect(el.textContent).toContain('1 gara richiede documenti da caricare a mano');
  });
});

describe('GarePage — range of amounts (D-37)', () => {
  it('keeps the tenders outside the range out of every tab but their own, which says how many they are', () => {
    const { fixture, el, store } = setup();
    store.available.set(true);
    store.tenders.set([
      t('1', { amountBand: 'IN_FASCIA' }),
      t('2', { amountBand: 'DA_VERIFICARE', amount: null }),
      t('3', { amountBand: 'ESCLUSA', amount: 5_000_000 }),
      t('4', { amountBand: 'ESCLUSA', amount: 10_000, category: 'TO_VERIFY' }),
    ]);
    store.summary.set({ foundToday: 0, inAnalysis: null, inPreparation: null, submitted: null, clarification: null, night: null });
    fixture.detectChanges();
    const tabs = () => [...el.querySelectorAll('[role=tab]')].map((x) => x.textContent?.replace(/\s+/g, ' ').trim());
    expect(tabs()).toEqual(['Tutte · 2', 'Compatibili · 2', 'Accettate · 0', 'Da verificare · 0', 'Da caricare · 0', 'Appalti integrati · 0', 'Manifestazioni d’interesse · 0', 'Scartate · 0', 'Escluse · 2']);
    expect(el.querySelectorAll('ui-tender-card').length).toBe(2); // the one without an amount is never hidden
    (el.querySelectorAll('[role=tab]')[8] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelectorAll('ui-tender-card').length).toBe(2);
  });
});

describe('GarePage — search', () => {
  function setupSearch() {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(GarePage);
    const store = TestBed.inject(TendersStore);
    store.available.set(true);
    store.tenders.set([
      t('TED-1', { title: 'Servizi di ingegneria per la scuola di Ancona', entity: 'Comune di Ancona', cig: 'B1234567AA' }),
      t('EC-2', { title: 'Direzione lavori del ponte', entity: 'Provincia di Lecce', cup: 'J11B22000010001' }),
      t('IF-3', { title: 'Collaudo statico della scuola', entity: 'Comune di Bari' }),
    ]);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const open = () => {
      [...el.querySelectorAll<HTMLButtonElement>('.bar-actions button')].find((b) => b.textContent?.includes('Cerca'))!.click();
      fixture.detectChanges();
    };
    const type = (value: string) => {
      const input = el.querySelector<HTMLInputElement>('input[type=search]')!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    return { el, fixture, open, type };
  }

  it('has no field until the button is pressed, then filters by every word typed', () => {
    const { el, open, type } = setupSearch();
    expect(el.querySelector('input[type=search]')).toBeNull();
    expect(el.querySelectorAll('ui-tender-card').length).toBe(3);
    open();
    type('scuola');
    expect(el.querySelectorAll('ui-tender-card').length).toBe(2);
    type('scuola bari');
    expect(el.querySelectorAll('ui-tender-card').length).toBe(1);
    expect(el.querySelector('.search .count')?.textContent?.trim()).toBe('1 gara');
  });

  it('finds by CIG, CUP and number, and ignores case and accents', () => {
    const { el, open, type } = setupSearch();
    open();
    for (const [text, expected] of [['b1234567aa', 1], ['j11b22000010001', 1], ['if-3', 1], ['ÀNCÒNA', 1], ['lecce', 1], ['nessuna corrispondenza', 0]] as const) {
      type(text);
      expect(el.querySelectorAll('ui-tender-card').length, text).toBe(expected);
    }
  });

  it('closing the search clears it, so nothing stays hidden without a sign', () => {
    const { el, open, type } = setupSearch();
    open();
    type('lecce');
    expect(el.querySelectorAll('ui-tender-card').length).toBe(1);
    open(); // pressed again: closes
    expect(el.querySelector('input[type=search]')).toBeNull();
    expect(el.querySelectorAll('ui-tender-card').length).toBe(3);
  });
});

describe('GarePage — the arrow of the card (D-40)', () => {
  afterEach(() => vi.restoreAllMocks());

  function open(tender: Partial<Tender>) {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(GarePage);
    const store = TestBed.inject(TendersStore);
    store.available.set(true);
    store.tenders.set([t('1', tender)]);
    fixture.detectChanges();
    const opened = vi.spyOn(window, 'open').mockReturnValue(null);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button.round[aria-label^="Apri la gara"]')!.click();
    return { opened, navigate };
  }

  it('goes to the site of the contracting authority in a new tab', () => {
    const { opened, navigate } = open({ url: 'https://appalti.comune.example/gara/1' });
    expect(opened).toHaveBeenCalledWith('https://appalti.comune.example/gara/1', '_blank', 'noopener,noreferrer');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('goes to the TED notice when that is the only link', () => {
    const { opened } = open({ url: 'https://ted.europa.eu/it/notice/-/detail/1-2026' });
    expect(opened).toHaveBeenCalledWith('https://ted.europa.eu/it/notice/-/detail/1-2026', '_blank', 'noopener,noreferrer');
  });

  it.each([
    ['only the Europaconcorsi card', 'https://www.europaconcorsi.com/bandi/1'],
    ['an address that is not https', 'http://appalti.comune.example/1'],
    ['no link at all', undefined],
  ])('opens the sheet inside the app with %s', (_name, url) => {
    const { opened, navigate } = open(url ? { url } : {});
    expect(opened).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/gare', '1']);
  });
});

describe('GarePage — calls for expressions of interest (D-39)', () => {
  it('keeps them in the main list without a ring and gives them a tab of their own', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(GarePage);
    const store = TestBed.inject(TendersStore);
    store.available.set(true);
    store.tenders.set([t('1', {}), t('2', { noticeKind: 'MANIFESTAZIONE_INTERESSE', feasibility: { percent: null } })]);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelectorAll('ui-tender-card').length).toBe(2);
    expect(el.querySelectorAll('ui-feasibility-ring').length).toBe(1);
    const tab = [...el.querySelectorAll<HTMLButtonElement>('[role=tab]')].find((x) => x.textContent?.includes('Manifestazioni'))!;
    expect(tab.textContent?.replace(/\s+/g, ' ').trim()).toBe('Manifestazioni d’interesse · 1');
    tab.click();
    fixture.detectChanges();
    expect(el.querySelectorAll('ui-tender-card').length).toBe(1);
  });
});

describe('GarePage — disciplinare line on the card', () => {
  it('says in words where the documents stand and shows nothing when the Edge sent none', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(GarePage);
    const store = TestBed.inject(TendersStore);
    const file = { id: 'a', name: 'Disciplinare.pdf', size: 10, origin: 'SCARICATO' as const };
    store.available.set(true);
    store.tenders.set([
      t('1', { documents: { state: 'AVAILABLE', files: [file], analysis: 'ANALIZZATA' } }),
      t('2', { documents: { state: 'TOO_LARGE', files: [], analysis: null } }),
      t('3', { documents: { state: 'TO_UPLOAD', files: [], analysis: null } }),
      t('4', {}),
    ]);
    fixture.detectChanges();
    const lines = [...(fixture.nativeElement as HTMLElement).querySelectorAll('ui-tender-card')].map((c) => c.querySelector('.docs')?.textContent?.trim() ?? null);
    expect(lines).toEqual(['Disciplinare: 1 documento · analizzato', 'Disciplinare oltre 100 MB: da caricare a mano', 'Disciplinare non scaricato: da caricare', null]);
  });
});

describe('GarePage — opening a kept document (D-31)', () => {
  const file = { id: 'doc-1', name: 'Disciplinare.pdf', size: 10, origin: 'SCARICATO' as const };

  function withDocument() {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(GarePage);
    TestBed.inject(TendersStore).available.set(true);
    TestBed.inject(TendersStore).tenders.set([t('EC-1', { documents: { state: 'AVAILABLE', files: [file], analysis: null } })]);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, http: TestBed.inject(HttpTestingController), button: (label: string) =>
      [...el.querySelectorAll<HTMLButtonElement>('.files button')].find((b) => b.textContent?.trim() === label)! };
  }

  function fakePopup() {
    const popup = { opener: 'x', location: { href: '' }, document: { title: '', body: { textContent: '' } }, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window);
    return popup;
  }

  afterEach(() => vi.restoreAllMocks());

  it('opens the window at once, asks the Hub for the inline PDF and shows it in the window', () => {
    const popup = fakePopup();
    URL.createObjectURL = vi.fn(() => 'blob:pdf');
    URL.revokeObjectURL = vi.fn();
    const { fixture, button, http } = withDocument();
    button('Apri').click();

    expect(window.open).toHaveBeenCalledWith('', '_blank');
    expect(popup.opener).toBeNull();
    expect(popup.document.body.textContent).toContain('Apertura');
    const req = http.expectOne((r) => r.url === '/api/tenders/EC-1/documents/doc-1');
    expect(req.request.params.get('disposition')).toBe('inline');
    expect(req.request.responseType).toBe('blob');
    req.flush(new Blob(['%PDF-1.7'], { type: 'application/pdf' }));
    fixture.detectChanges();
    expect(popup.location.href).toBe('blob:pdf');
  });

  it.each<[number, string]>([
    [503, 'Studio non collegato'],
    [504, 'non ha risposto in tempo'],
    [404, 'non è più disponibile'],
    [413, 'supera i 100 MB'],
    [403, 'permesso'],
    [500, 'Impossibile aprire'],
  ])('closes the window and says in words what went wrong (%s)', (status, words) => {
    const popup = fakePopup();
    const { fixture, el, button, http } = withDocument();
    button('Apri').click();
    http.expectOne((r) => r.url === '/api/tenders/EC-1/documents/doc-1').flush(new Blob([]), { status, statusText: 'x' });
    fixture.detectChanges();
    expect(popup.close).toHaveBeenCalled();
    expect(el.querySelector('[role=alert]')?.textContent).toContain(words);
  });

  it('says so when the browser blocks the window and does not call the Hub', () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    const { fixture, el, button, http } = withDocument();
    button('Apri').click();
    fixture.detectChanges();
    http.expectNone((r) => r.url.includes('/documents/'));
    expect(el.querySelector('[role=alert]')?.textContent).toContain('bloccato la finestra');
  });

  it('downloads with the attachment disposition and saves it under the document name', () => {
    URL.createObjectURL = vi.fn(() => 'blob:save');
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const { button, http } = withDocument();
    button('Scarica').click();
    const req = http.expectOne((r) => r.url === '/api/tenders/EC-1/documents/doc-1');
    expect(req.request.params.get('disposition')).toBe('attachment');
    req.flush(new Blob(['%PDF-1.7']));
    expect(click).toHaveBeenCalledOnce();
  });
});

describe('GarePage — uploading a document by hand (D-31)', () => {
  function withTender(state: 'TO_UPLOAD' | 'TOO_LARGE' = 'TO_UPLOAD') {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(GarePage);
    TestBed.inject(TendersStore).available.set(true);
    TestBed.inject(TendersStore).tenders.set([t('EC-1', { documents: { state, files: [], analysis: null } })]);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, http: TestBed.inject(HttpTestingController) };
  }

  /** Clicks Carica and plays the user choosing `file` in the browser's picker. */
  function choose(fixture: { detectChanges(): void }, el: HTMLElement, file: File | null) {
    const picker = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (this: HTMLInputElement) {
      expect(this.type).toBe('file');
      expect(this.accept).toContain('.pdf');
      Object.defineProperty(this, 'files', { value: file ? [file] : [] });
      this.dispatchEvent(new Event('change'));
    });
    el.querySelector<HTMLButtonElement>('button.upload')!.click();
    fixture.detectChanges();
    return picker;
  }

  afterEach(() => vi.restoreAllMocks());

  it('sends the file as the body with its name, shows the progress and says the requirements are being read', () => {
    vi.useFakeTimers();
    const { fixture, el, http } = withTender();
    const file = new File(['%PDF-1.7 corpo'], 'Disciplinare.pdf', { type: 'application/pdf' });
    choose(fixture, el, file);

    const req = http.expectOne((r) => r.url === '/api/tenders/EC-1/documents' && r.method === 'POST');
    expect(req.request.params.get('name')).toBe('Disciplinare.pdf');
    expect(req.request.body).toBe(file);
    expect(req.request.headers.get('Content-Type')).toBe('application/pdf');
    req.event({ type: 1, loaded: 50, total: 100 } as never); // HttpEventType.UploadProgress
    fixture.detectChanges();
    expect(el.textContent).toContain('Caricamento di Disciplinare.pdf: 50%');
    req.flush({ name: 'Disciplinare.pdf' }, { status: 201, statusText: 'Created' });
    fixture.detectChanges();
    expect(el.textContent).toContain('Documento caricato: Disciplinare.pdf');
    expect(el.textContent).not.toContain('Caricamento di');
    vi.useRealTimers();
  });

  it.each<[number, string]>([
    [415, 'non è un PDF'],
    [409, 'già presente'],
    [404, 'non è più disponibile'],
    [413, '100 MB'],
    [503, 'Studio non collegato'],
    [504, 'non ha risposto in tempo'],
    [403, 'permesso'],
    [500, 'Impossibile caricare'],
  ])('says in words what went wrong (%s)', (status, words) => {
    const { fixture, el, http } = withTender();
    choose(fixture, el, new File(['%PDF-1.7'], 'a.pdf'));
    http.expectOne((r) => r.method === 'POST').flush('', { status, statusText: 'x' });
    fixture.detectChanges();
    expect(el.querySelector('[role=alert]')?.textContent).toContain(words);
    expect(el.textContent).not.toContain('Caricamento di');
  });

  it('refuses an empty file and a file above 100 MB without calling the Hub', () => {
    const { fixture, el, http } = withTender();
    choose(fixture, el, new File([], 'vuoto.pdf'));
    expect(el.querySelector('[role=alert]')?.textContent).toContain('vuoto');
    const big = new File(['x'], 'grande.pdf');
    Object.defineProperty(big, 'size', { value: 101 * 1024 * 1024 });
    choose(fixture, el, big);
    expect(el.querySelector('[role=alert]')?.textContent).toContain('100 MB');
    http.expectNone((r) => r.method === 'POST');
  });

  it('does nothing when the picker is closed without a choice', () => {
    const { fixture, el, http } = withTender();
    choose(fixture, el, null);
    http.expectNone((r) => r.method === 'POST');
    expect(el.querySelector('[role=alert]')).toBeNull();
  });
});

describe('GarePage — requirement-by-requirement detail', () => {
  const answer = {
    notice: 'EC-1', asOf: '2026-11-02', percent: 67, rtpRequired: true, provisional: true, rtpRequirement: 'E.20', satisfied: 2,
    missing: 1, unverifiable: 0,
    rows: [
      { kind: 'SERVIZIO', label: 'E.20', outcome: 'MANCANTE', required: 200000, have: 110000, lacking: 90000, requiredServices: null, haveServices: 2, years: 10, provisional: false, reason: 'ANNI_10', page: 12, quote: 'x' },
      { kind: 'FATTURATO', label: 'Fatturato', outcome: 'SODDISFATTO', required: 1200000, have: 1260054, lacking: 0, requiredServices: null, haveServices: null, years: 3, provisional: true, reason: null, page: 14, quote: 'y' },
      { kind: 'PERSONALE', label: 'Coordinatore', outcome: 'NON_VERIFICABILE', required: null, have: null, lacking: null, requiredServices: null, haveServices: null, years: null, provisional: false, reason: 'NON_ANCORA_VERIFICABILE', page: 20, quote: 'z' },
    ],
  };

  function manager() {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: AuthService, useValue: { hasPermission: (p: string) => p === 'TENDERS_ALL' } }],
    });
    const fixture = TestBed.createComponent(GarePage);
    TestBed.inject(TendersStore).available.set(true);
    TestBed.inject(TendersStore).tenders.set([t('EC-1', { feasibility: { percent: 67, rtpRequired: true }, rtpRequirement: 'E.20' })]);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement, http: TestBed.inject(HttpTestingController) };
  }

  afterEach(() => vi.useRealTimers());

  it('asks the studio, polls the command and shows each requirement with what is missing and why', () => {
    vi.useFakeTimers();
    const { fixture, el, http } = manager();
    el.querySelector<HTMLButtonElement>('button.detail')!.click();
    http.expectOne('/api/tenders/EC-1/compatibility').flush({ commandId: 'c1' });
    vi.advanceTimersByTime(1); // the first poll runs on a timer
    http.expectOne('/api/commands/c1').flush({ id: 'c1', type: 'tenders.compare', status: 'SUCCEEDED', createdAt: 'x', result: answer, errorCode: null });
    fixture.detectChanges();

    const text = el.querySelector('.compat')!.textContent!;
    expect(text).toContain('67% dei requisiti verificabili è soddisfatto');
    expect(text).toContain('Calcolo provvisorio');
    expect(text).toContain('Mancante');
    expect(text).toContain('90.000');
    expect(text).toContain('Periodo non indicato: considerati gli ultimi 10 anni');
    expect(text).toContain('Non ancora verificabile');
    expect(text).toContain('pag. 12');
    expect(el.querySelectorAll('.compat tbody tr').length).toBe(3);
    el.querySelector<HTMLButtonElement>('.compat button')!.click();
    fixture.detectChanges();
    expect(el.querySelector('.compat')).toBeNull();
  });

  it('says so when the requirements were not read completely', () => {
    vi.useFakeTimers();
    const { fixture, el, http } = manager();
    el.querySelector<HTMLButtonElement>('button.detail')!.click();
    http.expectOne('/api/tenders/EC-1/compatibility').flush({ commandId: 'c2' });
    vi.advanceTimersByTime(1); // the first poll runs on a timer
    http.expectOne('/api/commands/c2').flush({ id: 'c2', type: 'tenders.compare', status: 'FAILED', createdAt: 'x', result: null, errorCode: 'NOT_AVAILABLE' });
    fixture.detectChanges();
    expect(el.querySelector('[role=alert]')?.textContent).toContain('non ancora letti completamente');
  });

  it('tells the manager to approve references when none is approved yet', () => {
    vi.useFakeTimers();
    const { fixture, el, http } = manager();
    el.querySelector<HTMLButtonElement>('button.detail')!.click();
    http.expectOne('/api/tenders/EC-1/compatibility').flush({ commandId: 'c3' });
    vi.advanceTimersByTime(1);
    http.expectOne('/api/commands/c3').flush({ id: 'c3', type: 'tenders.compare', status: 'FAILED', createdAt: 'x', result: null, errorCode: 'NO_APPROVED_REFERENCES' });
    fixture.detectChanges();
    expect(el.querySelector('[role=alert]')?.textContent).toContain('approva le referenze');
  });

  it('shows no detail button to who is not the tender manager', () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: AuthService, useValue: { hasPermission: () => false } }],
    });
    const fixture = TestBed.createComponent(GarePage);
    TestBed.inject(TendersStore).available.set(true);
    TestBed.inject(TendersStore).tenders.set([t('EC-1', { feasibility: { percent: 80 } })]);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('button.detail')).toBeNull();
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
  it('accepting moves a tender to Accettate, discarding to Scartate, recovering brings it back; the Hub decides', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(GarePage);
    const store = TestBed.inject(TendersStore);
    store.available.set(true);
    store.tenders.set([t('a', { category: 'TO_VERIFY' }), t('b', { category: 'TO_VERIFY' })]);
    store.summary.set({ foundToday: 0, inAnalysis: null, inPreparation: null, submitted: null, clarification: null, night: null });
    fixture.detectChanges();
    http.match('/api/tenders');
    const el: HTMLElement = fixture.nativeElement;
    const tab = (name: string) => [...el.querySelectorAll<HTMLButtonElement>('[role=tab]')].find((x) => x.textContent?.includes(name))!;
    const buttonOf = (card: number, text: string) =>
      [...el.querySelectorAll('ui-tender-card')[card].querySelectorAll<HTMLButtonElement>('.decide button')].find((b) => b.textContent?.trim() === text)!;

    buttonOf(0, 'Accetta').click();
    const put = http.expectOne('/api/tenders/a/decision');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ decision: 'ACCEPTED' });
    // nothing changes until the Hub confirms
    expect(el.querySelectorAll('ui-tender-card').length).toBe(2);
    put.flush({ value: 'ACCEPTED', by: 'mario', at: '2026-11-11T10:00:00Z' });
    fixture.detectChanges();
    expect(tab('Accettate').textContent).toContain('1');
    expect(tab('Da verificare').textContent).toContain('1');

    buttonOf(1, 'Scarta').click();
    http.expectOne('/api/tenders/b/decision').flush({ value: 'REJECTED', by: 'mario', at: '2026-11-11T10:01:00Z' });
    fixture.detectChanges();
    expect(el.querySelectorAll('ui-tender-card').length).toBe(1); // "Tutte" no longer lists the discarded one
    tab('Scartate').click();
    fixture.detectChanges();
    expect(el.querySelectorAll('ui-tender-card').length).toBe(1);

    buttonOf(0, 'Recupera').click();
    const del = http.expectOne('/api/tenders/b/decision');
    expect(del.request.method).toBe('DELETE');
    del.flush(null);
    fixture.detectChanges();
    expect(el.querySelectorAll('ui-tender-card').length).toBe(0);
    expect(tab('Da verificare').textContent).toContain('1');
  });

  it('says in words when the Hub refuses a decision and leaves the list as it was', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(GarePage);
    const store = TestBed.inject(TendersStore);
    store.available.set(true);
    store.tenders.set([t('a', { category: 'TO_VERIFY' })]);
    store.summary.set({ foundToday: 0, inAnalysis: null, inPreparation: null, submitted: null, clarification: null, night: null });
    fixture.detectChanges();
    http.match('/api/tenders');
    const el: HTMLElement = fixture.nativeElement;
    [...el.querySelectorAll<HTMLButtonElement>('.decide button')].find((b) => b.textContent?.trim() === 'Accetta')!.click();
    http.expectOne('/api/tenders/a/decision').flush({}, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(el.textContent).toContain('La gara non è più disponibile');
    expect(store.tenders()[0].decision).toBeUndefined();
  });
});

describe('Authority links (D-68)', () => {
  it('never presents a professional order as the authority, and offers the institutional site as such', () => {
    const order = { url: 'https://caserta.ordingegneri.it/blog/avviso', authorityUrl: 'https://www.comune.alfa.xx.it/' };
    expect(authoritySite(order)).toBeNull();
    expect(isThirdPartySite(order.url)).toBe(true);
    expect(institutionalSite(order)).toBe('https://www.comune.alfa.xx.it/');
    expect(isThirdPartySite('https://www.comune.ordona.fg.it/')).toBe(false);
    expect(institutionalSite({ url: 'https://portaleappalti.example.it/gara', authorityUrl: order.authorityUrl })).toBeNull();
    expect(institutionalSite({ url: undefined, authorityUrl: 'javascript:alert(1)' })).toBeNull();
  });
});

describe('GarePage — the upload queue and doubtful files (D-74)', () => {
  const missing = (over: object = {}) => ({ state: 'TO_UPLOAD' as const, files: [], analysis: null, ...over });

  function queue() {
    const { fixture, el, store } = setup();
    store.available.set(true);
    store.tenders.set([
      t('A', { documents: missing({ missingReason: 'NO_PORTAL_URL' }), authorityUrl: 'https://www.comune.example.it/' }),
      t('B', { documents: missing({ missingReason: 'CONTENT_MISMATCH', review: [{ id: 'doc-9', name: 'dubbio.pdf', size: 10 }] }) }),
      t('C', { documents: { state: 'AVAILABLE', files: [], analysis: null } }),
      t('D', { documents: missing(), amountBand: 'ESCLUSA' }),
      t('E', { documents: missing(), noticeKind: 'MANIFESTAZIONE_INTERESSE' }),
      t('F', { documents: missing(), category: 'DISCARDED' }),
    ]);
    fixture.detectChanges();
    [...el.querySelectorAll<HTMLElement>('[role=tab]')].find((x) => x.textContent?.includes('Da caricare'))!.click();
    fixture.detectChanges();
    return { fixture, el, http: TestBed.inject(HttpTestingController) };
  }

  it('lists only the tenders in range that miss their document, with the reason and where to get it', () => {
    const { el } = queue();
    expect([...el.querySelectorAll('ui-tender-card h3')].map((x) => x.textContent?.trim())).toEqual(['Gara A', 'Gara B']);
    expect(el.textContent).toContain('Manca un indirizzo utile');
    expect(el.textContent).toContain('1 con file già trovati da verificare');
    expect(el.querySelector<HTMLAnchorElement>('ui-tender-card a')?.textContent).toContain('Sito istituzionale');
  });

  it('sends the judgement on a doubtful file and does not send it twice while the first is on its way', () => {
    const { fixture, el, http } = queue();
    const yes = el.querySelector<HTMLButtonElement>('ui-doc-review button.yes')!;
    yes.click();
    yes.click();
    const req = http.expectOne((r) => r.url === '/api/tenders/B/documents/doc-9/review');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ accepted: true });
    req.flush('', { status: 503, statusText: 'x' });
    fixture.detectChanges();
    expect(el.querySelector('[role=alert]')?.textContent).toContain('Studio non collegato');
  });
});

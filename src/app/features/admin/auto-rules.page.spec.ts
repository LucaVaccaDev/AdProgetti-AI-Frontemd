import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { AutoRulesPage } from './auto-rules.page';

const rules = [
  { id: 'PAESAGGIO', label: 'Commissione del Paesaggio', enabled: true, rejected: 11, active: 11 },
  { id: 'SANITA', label: 'Sanità e ospedali', enabled: false, rejected: 4, active: 0 },
];

function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(AutoRulesPage);
  fixture.detectChanges();
  return { http, fixture, el: fixture.nativeElement as HTMLElement };
}

describe('AutoRulesPage', () => {
  it('lists the rules with their state and counters', async () => {
    const { http, fixture, el } = setup();
    http.expectOne('/api/tender-auto-rules').flush(rules);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('Commissione del Paesaggio');
    expect(el.textContent).toContain('Attiva');
    expect(el.textContent).toContain('Spenta');
    expect(el.textContent).toContain('11');
    fixture.destroy();
  });

  it('switches a rule off with a PUT and shows the new state', async () => {
    const { http, fixture, el } = setup();
    http.expectOne('/api/tender-auto-rules').flush(rules);
    await fixture.whenStable();
    fixture.detectChanges();
    (el.querySelector('tbody tr button') as HTMLButtonElement).click();
    const req = http.expectOne('/api/tender-auto-rules/PAESAGGIO');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ enabled: false });
    req.flush([{ ...rules[0], enabled: false }, rules[1]]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('spenta');
    fixture.destroy();
  });

  it('asks for a second click before recovering the discarded tenders', async () => {
    const { http, fixture, el } = setup();
    http.expectOne('/api/tender-auto-rules').flush(rules);
    await fixture.whenStable();
    fixture.detectChanges();
    const first = Array.from(el.querySelectorAll('tbody tr:first-child button')) as HTMLButtonElement[];
    first.find((b) => b.textContent?.includes('Recupera le scartate'))!.click();
    fixture.detectChanges();
    http.expectNone('/api/tender-auto-rules/PAESAGGIO/recover');
    expect(el.textContent).toContain('Conferma: recupera 11');
    const confirm = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Conferma')) as HTMLButtonElement;
    confirm.click();
    const req = http.expectOne('/api/tender-auto-rules/PAESAGGIO/recover');
    expect(req.request.method).toBe('POST');
    req.flush({ recovered: 11 });
    http.expectOne('/api/tender-auto-rules').flush([{ ...rules[0], active: 0 }, rules[1]]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('Recuperate 11 gare');
    fixture.destroy();
  });

  it('says so when the rules cannot be read', async () => {
    const { http, fixture, el } = setup();
    http.expectOne('/api/tender-auto-rules').flush('', { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('Non riesco a leggere le regole');
    fixture.destroy();
  });
});

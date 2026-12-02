import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { StudioProfileView } from './studio-profile.view';

const tick = () => new Promise<void>((r) => setTimeout(r, 5));

const profile = {
  turnover: [{ year: 2024, amount: 1000, status: 'PROVVISORIO', source: 'sito di prova' }],
  staff: [
    {
      id: 7, name: '<img src=x> Persona Inventata', siteRole: null, relation: 'COLLABORATORE', professions: ['INGEGNERE'],
      register: null, registerNumber: null, registeredOn: null, qualifications: [{ code: 'ANTINCENDIO', note: null, expiresOn: null }],
      startedOn: null, endedOn: null, confirmed: false,
    },
  ],
};

async function setup(section: 'turnover' | 'staff') {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(StudioProfileView);
  fixture.componentRef.setInput('section', section);
  fixture.detectChanges();
  http.expectOne('/api/studio').flush({ commandId: 'c1' });
  await tick();
  http.expectOne('/api/commands/c1').flush({ id: 'c1', type: 'studio.profile', status: 'SUCCEEDED', result: profile, errorCode: null });
  await fixture.whenStable();
  fixture.detectChanges();
  return { http, fixture, el: fixture.nativeElement as HTMLElement };
}

const button = (el: HTMLElement, label: string) =>
  [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)!;

describe('StudioProfileView', () => {
  it('shows the turnover and labels a provisional value', async () => {
    const { el } = await setup('turnover');
    expect(el.textContent).toContain('2024');
    expect(el.textContent).toContain('Provvisorio');
    expect(el.textContent).toContain('sito di prova');
  });

  it('shows the professionals as plain text and saves a confirmation with the same data', async () => {
    const { http, fixture, el } = await setup('staff');
    expect(el.querySelector('img')).toBeNull();
    expect(el.textContent).toContain('Da verificare');
    expect(el.textContent).toContain('Antincendio');
    button(el, 'Modifica').click();
    fixture.detectChanges();
    el.querySelector<HTMLInputElement>('input[formControlName="confirmed"]')!.click();
    button(el, 'Salva').click();
    const put = http.expectOne('/api/studio/staff/7');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body.confirmed).toBe(true);
    expect(put.request.body.professions).toEqual(['INGEGNERE']);
    expect(put.request.body.qualifications).toEqual([{ code: 'ANTINCENDIO', note: null, expiresOn: null }]);
  });

  it('removing a person asks twice', async () => {
    const { http, fixture, el } = await setup('staff');
    button(el, 'Elimina').click();
    fixture.detectChanges();
    http.expectNone('/api/studio/staff/7');
    button(el, 'Conferma eliminazione').click();
    expect(http.expectOne('/api/studio/staff/7').request.method).toBe('DELETE');
  });
});

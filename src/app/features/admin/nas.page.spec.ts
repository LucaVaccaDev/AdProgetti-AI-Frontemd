import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PageContext } from '../../core/ui/page-context';
import { NasPage } from './nas.page';

function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(NasPage);
  fixture.detectChanges();
  return { http, fixture, el: fixture.nativeElement as HTMLElement };
}

const roots = { path: '', total: 2, truncated: false, entries: [
  { name: 'gare:/GARE 2024', directory: true, size: 0, modifiedAt: '' },
  { name: 'gare:/GARE 2025', directory: true, size: 0, modifiedAt: '' },
] };

const tick = () => new Promise<void>((r) => setTimeout(r, 5));

async function answer(http: HttpTestingController, fixture: { whenStable(): Promise<unknown>; detectChanges(): void }, body: unknown, expectedPath: string) {
  const req = http.expectOne('/api/nas/list');
  expect(req.request.body.path).toBe(expectedPath);
  req.flush({ commandId: 'c1' });
  await tick();
  http.expectOne('/api/commands/c1').flush({ id: 'c1', type: 'nas.list', status: 'SUCCEEDED', result: body, errorCode: null });
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('NasPage', () => {
  it('starts from the allowed roots, with no download or preview controls', async () => {
    const { http, fixture, el } = setup();
    await answer(http, fixture, roots, '');
    expect(el.textContent).toContain('gare:/GARE 2025');
    expect(TestBed.inject(PageContext).title()).toContain('sola lettura');
    expect(el.querySelector('a[download], a[href]')).toBeNull();
  });

  it('opens a folder with the full logical path and shows names as plain text', async () => {
    const { http, fixture, el } = setup();
    await answer(http, fixture, roots, '');
    (Array.from(el.querySelectorAll('button.link')).find((b) => b.textContent?.includes('GARE 2025')) as HTMLButtonElement).click();
    await answer(http, fixture, {
      path: 'gare:/GARE 2025', total: 2, truncated: false,
      entries: [
        { name: 'Sotto', directory: true, size: 0, modifiedAt: '2025-03-01T10:00:00Z' },
        { name: '<img src=x onerror=alert(1)>.pdf', directory: false, size: 2_500_000, modifiedAt: '2025-03-02T10:00:00Z' },
      ],
    }, 'gare:/GARE 2025');
    expect(el.querySelector('img')).toBeNull();
    expect(el.textContent).toContain('<img src=x onerror=alert(1)>.pdf');
    expect(el.textContent).toContain('2 MB');
    (Array.from(el.querySelectorAll('button.link')).find((b) => b.textContent?.trim() === 'Sotto') as HTMLButtonElement).click();
    await answer(http, fixture, { path: 'gare:/GARE 2025/Sotto', total: 0, truncated: false, entries: [] }, 'gare:/GARE 2025/Sotto');
    expect(el.textContent).toContain('Cartella vuota');
    expect(el.querySelector('nav')?.textContent).toContain('Radici');
  });

  it('says plainly when the studio is not connected or the NAS is unreachable', async () => {
    const { http, fixture, el } = setup();
    http.expectOne('/api/nas/list').flush({ commandId: 'c1' });
    await tick();
    http.expectOne('/api/commands/c1').flush({ id: 'c1', type: 'nas.list', status: 'EXPIRED', result: null, errorCode: null });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('Studio non collegato');

    (el.querySelector('app-page-header button') as HTMLButtonElement).click();
    http.expectOne('/api/nas/list').flush({ commandId: 'c2' });
    await tick();
    http.expectOne('/api/commands/c2').flush({ id: 'c2', type: 'nas.list', status: 'FAILED', result: null, errorCode: 'UNAVAILABLE' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('NAS non raggiungibile');
  });

  it('shows a forbidden folder as such', async () => {
    const { http, fixture, el } = setup();
    http.expectOne('/api/nas/list').flush({ commandId: 'c1' });
    await tick();
    http.expectOne('/api/commands/c1').flush({ id: 'c1', type: 'nas.list', status: 'FAILED', result: null, errorCode: 'MODE_FORBIDDEN' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('Cartella non consentita');
  });
});

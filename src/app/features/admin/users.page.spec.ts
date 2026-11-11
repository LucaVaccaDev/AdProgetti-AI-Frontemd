import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { UsersPage } from './users.page';

describe('UsersPage role editing', () => {
  it('sends only the roles to the Hub and reloads the list', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(UsersPage);
    fixture.detectChanges();
    const u = { id: 'u1', username: 'mario', displayName: 'Mario', email: null, enabled: true, roles: ['COLLABORATOR'] };
    http.expectOne('/api/admin/users').flush([u]);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === 'Ruoli')!.click();
    fixture.detectChanges();
    const boxes = [...el.querySelectorAll<HTMLInputElement>('.reset-row input[type=checkbox]')];
    expect(boxes.filter((b) => b.checked).length).toBe(1);
    boxes.find((b) => !b.checked)!.click();
    fixture.detectChanges();
    [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === 'Salva ruoli')!.click();
    const req = http.expectOne((r) => r.method === 'PATCH' && r.url === '/api/admin/users/u1');
    expect(Object.keys(req.request.body as object)).toEqual(['roles']);
    expect((req.request.body as { roles: string[] }).roles.length).toBe(2);
    req.flush(u);
    http.expectOne('/api/admin/users').flush([u]);
  });
});

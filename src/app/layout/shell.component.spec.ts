import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../core/auth/auth.service';
import { PageContext } from '../core/ui/page-context';
import { ShellComponent } from './shell.component';

function setup(permissions: string[], roles = ['ADMINISTRATOR']) {
  const user = signal({ id: 'u1', username: 'gm', displayName: 'Giuseppe Mattera', email: null, enabled: true, roles });
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: AuthService, useValue: { user, hasPermission: (p: string) => permissions.includes(p), logout: () => undefined } },
    ],
  });
  const fixture = TestBed.createComponent(ShellComponent);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('ShellComponent', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('shows only the entries the user may open, in the Menu and Studio groups', () => {
    const { el } = setup(['AI_USE']);
    const labels = [...el.querySelectorAll('nav a.item')].map((a) => a.textContent?.trim());
    expect(labels).toEqual(['Panoramica', 'BIM', 'Foto', 'Ricerca e chat', 'Calendario', 'Commesse']);
    expect([...el.querySelectorAll('nav h2')].map((h) => h.textContent?.trim())).toEqual(['Menu', 'Studio']);
  });

  it('shows Amministrazione and Segreteria only with the matching permission', () => {
    const { el } = setup(['SYSTEM_READ', 'PROTOCOL_READ']);
    const labels = [...el.querySelectorAll('nav a.item')].map((a) => a.textContent?.trim());
    expect(labels).toContain('Segreteria');
    expect(labels).toContain('Amministrazione');
    expect(labels).not.toContain('Gare');
  });

  it('hides "Chiedi ad Alfonzo" without AI_USE', () => {
    expect(setup([]).el.querySelector('.alfonzo')).toBeNull();
  });

  it('shows "Chiedi ad Alfonzo" with AI_USE and mirrors the z in the name', () => {
    const { el } = setup(['AI_USE']);
    expect(el.querySelector('.alfonzo')?.getAttribute('aria-label')).toBe('Chiedi ad Alfonzo');
    expect(el.querySelector('.alfonzo i')?.textContent).toBe('z');
  });

  it('shows no counters when the Hub provides none, and does not invent a quota', () => {
    const { el } = setup(['AI_USE', 'PROTOCOL_READ']);
    expect(el.querySelector('.badge')).toBeNull();
    expect(el.querySelector('.quota')?.textContent).toContain('dato non ancora disponibile');
  });

  it('shows the user with role and online state', () => {
    const { el } = setup([]);
    expect(el.querySelector('.me')?.textContent).toContain('Giuseppe Mattera');
    expect(el.querySelector('.me')?.textContent).toContain('Amministratore · online');
  });

  it('collapses and expands the sidebar and remembers the choice per user', () => {
    const { fixture, el } = setup([]);
    const frame = el.querySelector('.frame') as HTMLElement;
    const toggle = el.querySelector('.toggle') as HTMLButtonElement;
    const wasOpen = !frame.classList.contains('collapsed');
    toggle.click();
    fixture.detectChanges();
    expect(frame.classList.contains('collapsed')).toBe(wasOpen);
    expect(toggle.getAttribute('aria-expanded')).toBe(String(!wasOpen));
    expect(localStorage.getItem('zio.sidebar.open.u1')).toBe(wasOpen ? '0' : '1');
  });

  it('restores a remembered closed state for the same user', () => {
    localStorage.setItem('zio.sidebar.open.u1', '0');
    const { fixture, el } = setup([]);
    fixture.detectChanges();
    expect(el.querySelector('.frame')?.classList.contains('collapsed')).toBe(true);
    // closed: items keep an accessible name
    expect(el.querySelector('nav a.item')?.getAttribute('aria-label')).toBe('Panoramica');
  });

  it('works when the browser storage is blocked', () => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new Error('blocked'); };
    try {
      const { fixture, el } = setup([]);
      expect(() => (el.querySelector('.toggle') as HTMLButtonElement).click()).not.toThrow();
      fixture.detectChanges();
    } finally {
      Storage.prototype.setItem = real;
    }
  });

  it('header: Panoramica falls back to the menu label with the long date; a page title wins', () => {
    const { fixture, el } = setup([]);
    expect(el.querySelector('.titles h1')?.textContent).toBe('Panoramica');
    expect(el.querySelector('.titles p')?.textContent).toMatch(/\d{4}$/);
    TestBed.inject(PageContext).set({}, 'Lavori', 'Amministrazione');
    fixture.detectChanges();
    expect(el.querySelector('.titles h1')?.textContent).toBe('Lavori');
    expect(el.querySelector('.titles p')?.textContent).toBe('Amministrazione');
  });

  it('header: date pill and a notification button that is not pretending to work', () => {
    const { el } = setup([]);
    expect(el.querySelector('.date')?.textContent?.trim().length).toBeGreaterThan(5);
    expect((el.querySelector('.bell') as HTMLButtonElement).disabled).toBe(true);
  });
});

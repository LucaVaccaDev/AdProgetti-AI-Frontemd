import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { UiAvatarComponent, UiBarsComponent, UiButtonComponent, UiCardComponent, UiListItemComponent, UiPillComponent, UiProgressComponent, UiStatComponent, UiTabsComponent, UiWeekCalendarComponent } from './ui';

@Component({
  imports: [UiButtonComponent, UiCardComponent, UiPillComponent, UiTabsComponent],
  template: `
    <ui-card title="Gare compatibili"><a cardAction>Tutte</a>corpo</ui-card>
    <button uiButton variant="secondary" id="b">Apri</button>
    <ui-pill tone="high">ALTA</ui-pill>
    <ui-tabs label="Filtri" [tabs]="tabs" [(selected)]="sel" />
  `,
})
class HostComponent {
  tabs = [{ id: 'all', label: 'Tutte' }, { id: 'crit', label: 'Criticità', count: 4 }];
  sel = signal('all');
}

describe('UI library', () => {
  it('card shows its title and projected action; button keeps native semantics with a variant', () => {
    const f = TestBed.createComponent(HostComponent);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelector('ui-card h2')?.textContent).toBe('Gare compatibili');
    expect(el.querySelector('ui-card [cardAction]')?.textContent).toBe('Tutte');
    const b = el.querySelector('#b') as HTMLButtonElement;
    expect(b.tagName).toBe('BUTTON');
    expect(b.getAttribute('data-variant')).toBe('secondary');
    expect(el.querySelector('ui-pill')?.getAttribute('data-tone')).toBe('high');
  });

  it('tabs mark the selected one, show counts and update the two-way binding', () => {
    const f = TestBed.createComponent(HostComponent);
    f.detectChanges();
    const tabs = [...(f.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('[role=tab]')];
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['true', 'false']);
    expect(tabs[1].textContent).toContain('Criticità · 4');
    tabs[1].click();
    f.detectChanges();
    expect(f.componentInstance.sel()).toBe('crit');
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
  });

  it('stat shows value and comparison, and says so when data is missing', () => {
    const f = TestBed.createComponent(UiStatComponent);
    f.componentRef.setInput('label', 'Protocolli della settimana');
    f.componentRef.setInput('value', 38);
    f.componentRef.setInput('previous', 32);
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).textContent).toContain('+6');
    expect((f.nativeElement as HTMLElement).textContent).toContain('rispetto alla settimana scorsa');
    f.componentRef.setInput('value', null);
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).textContent).toContain('Nessun dato disponibile');
  });

  it('avatar shows initials and presence in its accessible name', () => {
    const f = TestBed.createComponent(UiAvatarComponent);
    f.componentRef.setInput('name', 'Giuseppe Mattera');
    f.componentRef.setInput('presence', 'online');
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.textContent).toContain('GM');
    expect(el.getAttribute('aria-label')).toBe('Giuseppe Mattera, online');
  });

  it('progress clamps the value and exposes it to assistive technology', () => {
    const f = TestBed.createComponent(UiProgressComponent);
    f.componentRef.setInput('value', 140);
    f.componentRef.setInput('label', 'Avanzamento');
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).getAttribute('aria-valuenow')).toBe('100');
  });

  it('bars mark today and describe the data in text', () => {
    const f = TestBed.createComponent(UiBarsComponent);
    f.componentRef.setInput('values', [3, 8, 4, 12, 1]);
    f.componentRef.setInput('labels', ['L', 'M', 'M', 'G', 'V']);
    f.componentRef.setInput('todayIndex', 3);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelectorAll('.bar').length).toBe(5);
    expect(el.querySelectorAll('.bar')[3].classList.contains('today')).toBe(true);
    expect(el.querySelectorAll('.bar')[2].classList.contains('prev')).toBe(true);
    expect(el.querySelector('[role=img]')?.getAttribute('aria-label')).toContain('G: 12');
  });

  it('week calendar highlights today, marks days with events and moves by week', () => {
    const f = TestBed.createComponent(UiWeekCalendarComponent);
    f.componentRef.setInput('today', new Date(2026, 10, 5)); // Thursday 5 November 2026
    f.componentRef.setInput('eventDates', ['2026-11-03', '2026-11-06']);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    const days = [...el.querySelectorAll('.day')];
    expect(days.map((d) => d.querySelector('b')?.textContent)).toEqual(['2', '3', '4', '5', '6', '7', '8']);
    expect(days[3].classList.contains('today')).toBe(true);
    expect([...el.querySelectorAll('i.has')].length).toBe(2);
    expect(el.querySelector('h3')?.textContent).toBe('Novembre 2026');
    (el.querySelectorAll('button')[1] as HTMLButtonElement).click();
    f.detectChanges();
    expect([...el.querySelectorAll('.day b')].map((b) => b.textContent)[0]).toBe('9');
    expect(el.querySelector('.day.today')).toBeNull();
  });

  it('list item shows title and detail', () => {
    const f = TestBed.createComponent(UiListItemComponent);
    f.componentRef.setInput('icon', 'calendar');
    f.componentRef.setInput('title', 'Sopralluogo');
    f.componentRef.setInput('detail', 'Mar 10 · ore 10:00');
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).textContent).toContain('Sopralluogo');
    expect((f.nativeElement as HTMLElement).textContent).toContain('Mar 10');
  });
});

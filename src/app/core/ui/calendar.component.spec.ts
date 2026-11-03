import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { MonthCalendarComponent } from './calendar.component';

function setup(events: { date: string }[] = []) {
  const fixture = TestBed.createComponent(MonthCalendarComponent);
  fixture.componentRef.setInput('today', new Date(2026, 10, 2));
  fixture.componentRef.setInput('events', events);
  fixture.detectChanges();
  return fixture;
}

describe('MonthCalendarComponent', () => {
  it('starts the week on Monday: November 2026 begins on a Sunday', () => {
    const el: HTMLElement = setup().nativeElement;
    expect(el.querySelectorAll('.cell.blank').length).toBe(6);
    expect(el.querySelectorAll('button.cell').length).toBe(30);
    expect(el.querySelector('h3')?.textContent).toBe('Novembre 2026');
  });

  it('marks today and days with events', () => {
    const el: HTMLElement = setup([{ date: '2026-11-03' }, { date: '2026-11-20' }, { date: '2026-11-20' }]).nativeElement;
    expect(el.querySelector('.num.today')?.textContent?.trim()).toBe('2');
    expect([...el.querySelectorAll('.num.has')].map((n) => n.textContent?.trim())).toEqual(['3', '20']);
    expect(el.textContent).toContain('2 impegni');
  });

  it('moves to the next month', () => {
    const fixture = setup();
    const el: HTMLElement = fixture.nativeElement;
    (el.querySelector('button[aria-label="Mese successivo"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('h3')?.textContent).toBe('Dicembre 2026');
  });
});

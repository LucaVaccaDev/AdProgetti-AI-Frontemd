import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { PageContext } from '../../core/ui/page-context';
import { SectionData, SectionPage } from './section.page';

function setup(data: SectionData) {
  TestBed.configureTestingModule({ providers: [{ provide: ActivatedRoute, useValue: { data: of(data), snapshot: { data } } }] });
  const fixture = TestBed.createComponent(SectionPage);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

const SEGRETERIA: SectionData = {
  category: 'Segreteria',
  title: 'Protocollo',
  actions: ['Registro Excel', 'Protocolla ora'],
  tabs: ['Da verificare', 'Quarantena'],
  summary: 'Le email non protocollate compaiono qui.',
  release: 2,
};

describe('SectionPage', () => {
  it('hands the title to the shell and shows disabled actions with the main one in blue', () => {
    const { el } = setup(SEGRETERIA);
    expect(TestBed.inject(PageContext).title()).toBe('Protocollo');
    const buttons = [...el.querySelectorAll<HTMLButtonElement>('button[uiButton]')];
    expect(buttons.map((b) => b.disabled)).toEqual([true, true]);
    expect(buttons.map((b) => b.getAttribute('data-variant'))).toEqual(['secondary', 'primary']);
  });

  it('switches tabs and says honestly that there is no data and when the section becomes active', () => {
    const { fixture, el } = setup(SEGRETERIA);
    const tabs = [...el.querySelectorAll<HTMLButtonElement>('[role=tab]')];
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['true', 'false']);
    tabs[1].click();
    fixture.detectChanges();
    expect(el.querySelector('ui-card h2')?.textContent).toBe('Quarantena');
    expect(el.textContent).toContain('Nessun dato disponibile');
    expect(el.textContent).toContain('Release 2');
  });
});

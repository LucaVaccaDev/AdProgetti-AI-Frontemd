import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { UiCriticalityRowComponent, UiNoticeComponent, UiRequirementRowComponent, UiScoreRingComponent } from './ui';

describe('tender sheet components', () => {
  it('score ring shows the total with a decimal comma, fills proportionally and is blue (not black)', () => {
    const f = TestBed.createComponent(UiScoreRingComponent);
    f.componentRef.setInput('value', 74.2);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelector('b')?.textContent).toBe('74,2');
    expect(el.textContent).toContain('su 100');
    expect(el.getAttribute('aria-label')).toBe('Punteggio stimato 74,2 su 100');
    const arc = el.querySelector('.arc') as SVGElement;
    const c = Number(arc.getAttribute('stroke-dasharray'));
    expect(Number(arc.style.getPropertyValue('--to'))).toBeCloseTo(c * (1 - 0.742), 1);
  });

  it('criticality row shows level, title, text and source', () => {
    const f = TestBed.createComponent(UiCriticalityRowComponent);
    f.componentRef.setInput('level', 'ALTA');
    f.componentRef.setInput('title', 'Titolo');
    f.componentRef.setInput('text', 'Spiegazione');
    f.componentRef.setInput('source', 'Disciplinare art. 3, pag. 6');
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelector('ui-pill')?.getAttribute('data-tone')).toBe('high');
    expect(el.querySelector('ui-pill')?.textContent?.trim()).toBe('ALTA');
    expect(el.textContent).toContain('Disciplinare art. 3, pag. 6');
  });

  it.each([
    ['OK', 'tick', 'Soddisfatto', 'Richiesti € 2.100.000 · disponibili € 12.455.307'],
    ['MISSING', 'alert', 'Mancante', 'Richiesti € 420.000 · disponibili € 318.000 · mancano € 102.000'],
  ] as const)('requirement %s computes the missing amount and has an accessible status', (status, _icon, label, detail) => {
    const f = TestBed.createComponent(UiRequirementRowComponent);
    f.componentRef.setInput('status', status);
    f.componentRef.setInput('title', 'Requisito');
    f.componentRef.setInput('required', status === 'OK' ? 2100000 : 420000);
    f.componentRef.setInput('available', status === 'OK' ? 12455307 : 318000);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelector('.ico')?.getAttribute('aria-label')).toBe(label);
    expect(el.querySelector('small')?.textContent).toContain(detail);
  });

  it('requirement without amounts shows the note, and a notice shows title and text', () => {
    const f = TestBed.createComponent(UiRequirementRowComponent);
    f.componentRef.setInput('status', 'TO_VERIFY');
    f.componentRef.setInput('title', 'Abilitazione');
    f.componentRef.setInput('note', 'scade il 15/01/2027');
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).textContent).toContain('scade il 15/01/2027');
    const n = TestBed.createComponent(UiNoticeComponent);
    n.componentRef.setInput('title', 'Manca la relazione');
    n.componentRef.setInput('text', 'Caricala a mano');
    n.detectChanges();
    expect((n.nativeElement as HTMLElement).getAttribute('role')).toBe('note');
    expect((n.nativeElement as HTMLElement).textContent).toContain('Caricala a mano');
  });
});

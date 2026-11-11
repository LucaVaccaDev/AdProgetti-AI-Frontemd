import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { compare } from './compare';
import { feasibilityState } from './feasibility';
import { UiFeasibilityRingComponent } from './ui-feasibility-ring.component';

describe('feasibilityState (Allegato F.2)', () => {
  it('is green from 75% upwards and yellow below', () => {
    expect(feasibilityState({ percent: 75 })).toBe('ok');
    expect(feasibilityState({ percent: 92 })).toBe('ok');
    expect(feasibilityState({ percent: 74 })).toBe('warn');
  });

  it('is red when an RTP is needed or another blocking issue exists, whatever the percentage', () => {
    expect(feasibilityState({ percent: 98, rtpRequired: true })).toBe('ko');
    expect(feasibilityState({ percent: 98, blocking: true })).toBe('ko');
    expect(feasibilityState({ percent: 20, blocking: true })).toBe('ko');
  });

  it('is green with a tick for reported tenders', () => {
    expect(feasibilityState({ percent: null, reported: true })).toBe('reported');
  });

  it('does not invent a value: no percentage means unknown', () => {
    expect(feasibilityState({ percent: null })).toBe('unknown');
  });

  it('uses the administrator threshold', () => {
    expect(feasibilityState({ percent: 60, threshold: 50 })).toBe('ok');
    expect(feasibilityState({ percent: 60, threshold: 75 })).toBe('warn');
  });
});

describe('UiFeasibilityRingComponent', () => {
  function render(inputs: Record<string, unknown>): HTMLElement {
    const f = TestBed.createComponent(UiFeasibilityRingComponent);
    for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
    f.detectChanges();
    return f.nativeElement;
  }

  it('shows the percentage, the state and an accessible label', () => {
    const el = render({ percent: 92 });
    expect(el.getAttribute('data-state')).toBe('ok');
    expect(el.textContent).toContain('92%');
    expect(el.getAttribute('aria-label')).toBe('Fattibilità 92%');
  });

  it('fills the arc proportionally, starting from a full circumference', () => {
    const el = render({ percent: 50 });
    const arc = el.querySelector('.arc') as SVGElement;
    const c = Number(arc.getAttribute('stroke-dasharray'));
    expect(Number((arc.style.getPropertyValue('--to') || '0'))).toBeCloseTo(c / 2, 1);
  });

  it('shows the tick and "segnalata" for reported tenders', () => {
    const el = render({ percent: null, reported: true });
    expect(el.getAttribute('data-state')).toBe('reported');
    expect(el.textContent).toContain('segnalata');
    expect(el.querySelector('svg path')).not.toBeNull();
  });

  it('shows a dash and "non calcolata" when there is no value', () => {
    const el = render({ percent: null });
    expect(el.textContent).toContain('—');
    expect(el.textContent).toContain('non calcolata');
  });
});

describe('compare', () => {
  it('signs the delta and tells better from worse', () => {
    expect(compare(38, 32, 'rispetto alla settimana scorsa')).toMatchObject({ value: '+6', tone: 'better' });
    expect(compare(6, 8, 'x')).toMatchObject({ value: '−2', tone: 'worse' });
    expect(compare(6, 8, 'x', false)).toMatchObject({ tone: 'better' });
    expect(compare(5, 5, 'x')).toMatchObject({ value: 'invariato', tone: 'same' });
  });

  it('says so when there is nothing to compare with', () => {
    expect(compare(5, null, 'x')).toMatchObject({ value: '', text: 'Confronto non disponibile', tone: 'none' });
  });
});

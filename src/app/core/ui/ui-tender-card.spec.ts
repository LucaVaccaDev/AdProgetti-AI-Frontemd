import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { Tender, UiTenderCardComponent } from './ui';

const base: Tender = {
  id: 't1', typeLabel: 'OEPV', integrated: false, category: 'COMPATIBLE', title: 'PFTE e DL scuola', entity: 'Comune di Prova',
  amount: 184300, deadline: '2026-11-28', workIds: ['E.08', 'IA.02'], feasibility: { percent: 92 },
};

function render(t: Partial<Tender>) {
  const f = TestBed.createComponent(UiTenderCardComponent);
  f.componentRef.setInput('tender', { ...base, ...t });
  f.detectChanges();
  return { f, el: f.nativeElement as HTMLElement };
}

describe('UiTenderCardComponent', () => {
  it('shows type, status, title, entity, amount, deadline with work ids', () => {
    const { el } = render({});
    const text = el.textContent ?? '';
    expect(text).toContain('OEPV');
    expect(text).toContain('Fattibile');
    expect(text).toContain('PFTE e DL scuola');
    expect(text).toContain('Comune di Prova');
    expect(text).toContain('€ 184.300');
    expect(text).toContain('Scade 28/11 · E.08 · IA.02');
    expect(text).not.toContain('Probabilità storica');
  });

  it.each<[Tender['feasibility'], string, string]>([
    [{ percent: 75 }, 'ok', 'Fattibile'],
    [{ percent: 74 }, 'warn', 'Da valutare'],
    [{ percent: 98, rtpRequired: true }, 'ko', 'Serve RTP · IA.02'],
    [{ percent: 20, blocking: true }, 'ko', 'Criticità bloccante'],
    [{ percent: null, reported: true }, 'reported', 'Su segnalazione'],
    [{ percent: null }, 'unknown', 'Analisi in corso'],
  ])('feasibility %o gives state %s and label %s', (feasibility, state, label) => {
    const { el } = render({ feasibility, rtpRequirement: feasibility.rtpRequired ? 'IA.02' : undefined });
    expect(el.getAttribute('data-state')).toBe(state);
    expect(el.querySelector('.status ui-pill')?.textContent?.trim()).toBe(label);
    expect(el.querySelector('ui-feasibility-ring')?.getAttribute('data-state')).toBe(state);
  });

  it('does not invent an amount', () => {
    const { el } = render({ amount: null });
    expect(el.textContent).toContain('Importo non indicato');
  });

  it('uses the administrator threshold', () => {
    const f = TestBed.createComponent(UiTenderCardComponent);
    f.componentRef.setInput('tender', { ...base, feasibility: { percent: 60 } });
    f.componentRef.setInput('threshold', 50);
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).getAttribute('data-state')).toBe('ok');
  });

  it('open and save buttons have accessible names and emit the tender id', () => {
    const { f, el } = render({});
    const opened: string[] = [];
    const saved: string[] = [];
    f.componentInstance.open.subscribe((id) => opened.push(id));
    f.componentInstance.save.subscribe((id) => saved.push(id));
    const [open, save] = [...el.querySelectorAll<HTMLButtonElement>('button.round')];
    expect(open.getAttribute('aria-label')).toBe('Apri la gara PFTE e DL scuola');
    open.click();
    save.click();
    expect(opened).toEqual(['t1']);
    expect(saved).toEqual(['t1']);
  });
  it('offers Accetta and Scarta next to the status, and Annulla or Recupera once decided', () => {
    const { f, el } = render({});
    const accepted: string[] = [];
    const rejected: string[] = [];
    f.componentInstance.accept.subscribe((id) => accepted.push(id));
    f.componentInstance.reject.subscribe((id) => rejected.push(id));
    const buttons = [...el.querySelectorAll<HTMLButtonElement>('.decide button')];
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(['Accetta', 'Scarta']);
    buttons[0].click();
    buttons[1].click();
    expect(accepted).toEqual(['t1']);
    expect(rejected).toEqual(['t1']);
  });

  it.each<['ACCEPTED' | 'REJECTED', string, string]>([['ACCEPTED', 'Accettata', 'Annulla'], ['REJECTED', 'Scartata', 'Recupera']])(
    'a %s tender is labelled %s and offers only %s',
    (value, label, action) => {
      const { f, el } = render({ decision: { value, by: 'mario', at: '2026-11-11T10:00:00Z' } });
      const restored: string[] = [];
      f.componentInstance.restore.subscribe((id) => restored.push(id));
      expect(el.querySelector('.status ui-pill')?.textContent?.trim()).toBe(label);
      const buttons = [...el.querySelectorAll<HTMLButtonElement>('.decide button')];
      expect(buttons.map((b) => b.textContent?.trim())).toEqual([action]);
      buttons[0].click();
      expect(restored).toEqual(['t1']);
    },
  );

  it('offers Apri and Scarica for each kept document and emits which one', () => {
    const file = { id: 'd1', name: 'Disciplinare.pdf', size: 10, origin: 'SCARICATO' as const };
    const { f, el } = render({ documents: { state: 'AVAILABLE', files: [file], analysis: null } });
    const views: unknown[] = [];
    const downloads: unknown[] = [];
    f.componentInstance.viewDocument.subscribe((r) => views.push(r));
    f.componentInstance.downloadDocument.subscribe((r) => downloads.push(r));
    const [open, save] = [...el.querySelectorAll<HTMLButtonElement>('.files button')];
    expect(open.textContent?.trim()).toBe('Apri');
    expect(save.textContent?.trim()).toBe('Scarica');
    open.click();
    save.click();
    const expected = { tenderId: 't1', documentId: 'd1', name: 'Disciplinare.pdf' };
    expect(views).toEqual([expected]);
    expect(downloads).toEqual([expected]);
  });

  it.each(['TOO_LARGE', 'TO_UPLOAD'] as const)('has no document buttons when the state is %s', (state) => {
    const { el } = render({ documents: { state, files: [], analysis: null } });
    expect(el.querySelector('.files')).toBeNull();
  });

  it.each(['AVAILABLE', 'TOO_LARGE', 'TO_UPLOAD'] as const)('offers Carica when the documents are %s and says which tender', (state) => {
    const { f, el } = render({ documents: { state, files: [], analysis: null } });
    const asked: string[] = [];
    f.componentInstance.uploadDocument.subscribe((id) => asked.push(id));
    el.querySelector<HTMLButtonElement>('button.upload')!.click();
    expect(asked).toEqual(['t1']);
  });

  it('has no Carica button when the Edge sent no information about documents', () => {
    const { el } = render({});
    expect(el.querySelector('button.upload')).toBeNull();
  });

  it('shows the percentage and says when it is provisional', () => {
    const { el } = render({ feasibility: { percent: 82 }, feasibilityProvisional: true });
    expect(el.textContent).toContain('82');
    expect(el.textContent).toContain('Calcolo provvisorio');
    expect(render({ feasibility: { percent: 82 } }).el.textContent).not.toContain('Calcolo provvisorio');
  });

  it('asks a partner, with the missing requirement, when one is missing', () => {
    const { el } = render({ feasibility: { percent: 50, rtpRequired: true }, rtpRequirement: 'E.20' });
    expect(el.textContent).toContain('Serve RTP · E.20');
  });

  it('offers the detail only to who may see the studio figures, and only when there is a result', () => {
    const detail = (allowed: boolean, t: Partial<Tender>) => {
      const { f, el } = render(t);
      f.componentRef.setInput('detailAllowed', allowed);
      f.detectChanges();
      return { f, button: el.querySelector<HTMLButtonElement>('button.detail') };
    };
    expect(detail(false, { feasibility: { percent: 80 } }).button).toBeNull();
    expect(detail(true, { feasibility: { percent: null } }).button).toBeNull();
    const { f, button } = detail(true, { feasibility: { percent: 80 } });
    const asked: string[] = [];
    f.componentInstance.showCompatibility.subscribe((id) => asked.push(id));
    button!.click();
    expect(asked).toEqual(['t1']);
    expect(detail(true, { feasibility: { percent: null, rtpRequired: true } }).button).not.toBeNull();
  });

  it('shows CIG and CUP, and says "assente" when one is missing', () => {
    const { el } = render({ cig: 'B3A1C2D4E5', cup: 'J81B21000340001' });
    const codes = el.querySelector('.codes')!;
    expect(codes.textContent).toContain('CIG B3A1C2D4E5');
    expect(codes.textContent).toContain('CUP J81B21000340001');
    expect(render({}).el.querySelector('.codes')!.textContent).toContain('CIG assente');
    expect(render({}).el.querySelector('.codes')!.textContent).toContain('CUP assente');
    expect(render({ cig: 'B3A1C2D4E5' }).el.querySelector('.codes')!.textContent).toContain('CUP assente');
  });

  it('a call for expressions of interest shows no ring and no detail button, only the plain label', () => {
    const { el } = render({ noticeKind: 'MANIFESTAZIONE_INTERESSE', feasibility: { percent: null }, feasibilityProvisional: true });
    expect(el.querySelector('ui-feasibility-ring')).toBeNull();
    expect(el.textContent).toContain('Nessun calcolo');
    expect(el.textContent).not.toContain('Probabilità storica');
    expect(el.textContent).not.toContain('Calcolo provvisorio');
    expect(el.querySelector('.status ui-pill')?.textContent?.trim()).toBe('Manifestazione d’interesse');
  });

  it('an ordinary tender still shows the ring', () => {
    const { el } = render({ noticeKind: 'GARA' });
    expect(el.querySelector('ui-feasibility-ring')).not.toBeNull();
    expect(el.textContent).not.toContain('Probabilità storica');
  });

  it.each([['TED', 'TED'], ['EUROPACONCORSI', 'Europaconcorsi'], ['INFORDAT', 'Infordat']])('says where the tender comes from (%s)', (source, name) => {
    const { el } = render({ source });
    expect(el.querySelector('.source')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(`Fonte: ${name}`);
  });

  it('shows no source line when the source is not known', () => {
    expect(render({}).el.querySelector('.source')).toBeNull();
  });

  it('labels an estimate as such and offers no verified detail for it', () => {
    const { el } = render({ feasibility: { percent: 63 }, feasibilityEstimated: true });
    const text = el.textContent ?? '';
    expect(text).toContain('63%');
    expect(text).toContain('stima');
    expect(text).toContain('Stima dall\'importo, senza il disciplinare');
    expect(el.querySelector('.detail')).toBeNull();
    expect(el.querySelector('ui-feasibility-ring')?.getAttribute('aria-label')).toContain('stimata');
  });

  it('does not call a verified percentage an estimate', () => {
    const { el } = render({ feasibility: { percent: 92 } });
    expect(el.textContent).not.toContain('Stima dall');
    expect(el.querySelector('ui-feasibility-ring')?.getAttribute('aria-label')).not.toContain('stimata');
  });
});

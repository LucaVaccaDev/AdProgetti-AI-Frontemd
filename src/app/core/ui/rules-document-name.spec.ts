import { rulesDocumentName } from './tender.models';

describe('rulesDocumentName', () => {
  it('calls the rules of a competition the bando di concorso', () => {
    expect(rulesDocumentName({ noticeKind: 'CONCORSO' })).toBe('Bando di concorso');
    expect(rulesDocumentName({ noticeKind: 'GARA' })).toBe('Disciplinare');
    expect(rulesDocumentName({})).toBe('Disciplinare');
  });
});

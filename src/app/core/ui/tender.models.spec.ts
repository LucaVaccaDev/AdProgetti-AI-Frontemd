import { authoritySite } from './tender.models';

describe('authoritySite', () => {
  it('returns the authority page found for a tender', () => {
    expect(authoritySite({ url: 'https://www.asst-cremona.it/bandi/gara-europea' })).toBe('https://www.asst-cremona.it/bandi/gara-europea');
  });

  it('is null for the cards of Infordat and Europaconcorsi, so the arrow opens the internal sheet', () => {
    expect(authoritySite({ url: 'https://www.infordat.com/scheda/123' })).toBeNull();
    expect(authoritySite({ url: 'https://www.europaconcorsi.com/bandi/123' })).toBeNull();
  });

  it('is null without an address or with an unsafe one', () => {
    expect(authoritySite({ url: undefined })).toBeNull();
    expect(authoritySite({ url: 'javascript:alert(1)' })).toBeNull();
  });
});

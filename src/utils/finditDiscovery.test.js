import { describe, expect, it } from 'vitest';
import { compareFinditOffers, finditDraftPath, readFinditDraft } from './finditDiscovery';

describe('FINDiT search handoff', () => {
  it('round-trips multilingual searches and carries a Food Market category', () => {
    const url = new URL(finditDraftPath({ query: '  عسل & زيت + miel  ', section: 'mida', city: ' طنجة ' }), 'https://rifkando.test');
    expect(url.pathname).toBe('/findit/dashboard');
    expect(readFinditDraft(url.searchParams)).toEqual({ title: 'عسل & زيت + miel', city: 'طنجة', category: 'Food & Local Products' });
  });

  it('ignores unmarked parameters and bounds draft fields', () => {
    expect(readFinditDraft(new URLSearchParams({ title: 'Not a draft' }))).toBeNull();
    const draft = readFinditDraft(new URLSearchParams({ compose: '1', title: 'a'.repeat(300), city: 'b'.repeat(101), category: 'invented' }));
    expect(draft).toEqual({ title: 'a'.repeat(120), city: 'b'.repeat(100), category: 'Other' });
  });

  it('puts active offers first and compares item price without mutating input', () => {
    const offers = [{ id: 1, status: 'withdrawn', price: 1 }, { id: 2, status: 'active', price: 12 }, { id: 3, status: 'active', price_minor: 900 }];
    expect(compareFinditOffers(offers).map(offer => offer.id)).toEqual([3, 2, 1]);
    expect(offers.map(offer => offer.id)).toEqual([1, 2, 3]);
  });
});

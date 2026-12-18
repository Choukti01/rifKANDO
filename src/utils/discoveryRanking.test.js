import { describe, it, expect } from 'vitest';
import { rankDiscovery } from './discoveryRanking';

const product = (id, title, extra = {}) => ({ id, title, stock: 2, status: 'published', ...extra });
describe('discovery ranking', () => {
  it('prioritizes category and accent-insensitive title matches, excluding the current listing', () => {
    const rows = [product(1, 'New chair'), product(2, 'Camera case'), product(3, 'Caméra lens', { category: 'Photo' }), product(4, 'Camera')];
    expect(rankDiscovery('products', rows, { context: { section: 'products', id: 4, title: 'Camera', category: 'Photo' } }).map(row => row.id))
      .toEqual([3, 2, 1]);
  });
  it('ranks by saved titles on request and filters saved, own, sold out, duplicate and wrong-section stock', () => {
    const rows = [product(1, 'New chair'), product(2, 'Camera'), product(3, 'Camera case'), product(3, 'Duplicate'),
      product(4, 'Camera for me', { seller_id: 7 }), product(5, 'Sold out camera', { stock: 0 }), product(6, 'Local honey', { marketplace_section: 'mida' })];
    expect(rankDiscovery('products', rows, { viewerId: 7, favorites: [{ type: 'product', item_id: 2, title: 'Camera' }] }).map(row => row.id)).toEqual([3, 1]);
    expect(rankDiscovery('food', rows).map(row => row.id)).toEqual([6]);
  });
  it('keeps independent IDs across domains and only recommends active public requests', () => {
    const context = { section: 'courses', id: 1 };
    const rows = [{ id: 1, title: 'طلب دراجة', status: 'active' }, { id: 2, title: 'Archived', status: 'closed' }];
    expect(rankDiscovery('findit', rows, { context })).toEqual([rows[0]]);
    expect(rankDiscovery('services', [{ id: 1, title: 'Photography', status: 'published' }], { context })).toHaveLength(1);
  });
});

export const finditCategoryKeys = Object.freeze({
  'Auto & Parts': 'auto',
  'Phones & Electronics': 'electronics',
  'Home & Appliances': 'home',
  'Tools & Equipment': 'tools',
  'Fashion & Accessories': 'fashion',
  'Food & Local Products': 'food',
  Other: 'other',
});

const productCategories = { electronics: 'Phones & Electronics', home: 'Home & Appliances', fashion: 'Fashion & Accessories' };
const clean = (value, max) => String(value ?? '').trim().slice(0, max);

export function finditDraftPath({ query, section, category, city } = {}) {
  const params = new URLSearchParams({ compose: '1' });
  const title = clean(query, 120);
  const location = clean(city, 100);
  if (title) params.set('title', title);
  if (location) params.set('city', location);
  if (section === 'mida') params.set('category', 'Food & Local Products');
  else if (Object.hasOwn(productCategories, category)) params.set('category', productCategories[category]);
  return '/findit/dashboard?' + params.toString();
}

export function readFinditDraft(params) {
  if (params.get('compose') !== '1') return null;
  const category = params.get('category');
  return {
    title: clean(params.get('title'), 120),
    city: clean(params.get('city'), 100),
    category: Object.hasOwn(finditCategoryKeys, category) ? category : 'Other',
  };
}

export function compareFinditOffers(offers) {
  const price = (offer) => Number(offer.price_minor ?? Math.round(Number(offer.price) * 100));
  return [...offers].sort((a, b) => Number(b.status === 'active') - Number(a.status === 'active')
    || (a.status === 'active' && b.status === 'active' ? price(a) - price(b) : 0)
    || Number(b.id) - Number(a.id));
}

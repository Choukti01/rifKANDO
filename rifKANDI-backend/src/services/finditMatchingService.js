'use strict';

const { matchesCity, normalizeSearchText } = require('../utils/catalogSearch');

// Suggestions are deliberately conservative: a match is not a promise of availability.
const stopWords = new Set(['the', 'and', 'for', 'with', 'une', 'des', 'les', 'pour', 'avec', 'من', 'في', 'على']);
const foodCategory = 'Food & Local Products';
const categoryByListing = { electronics: 'Phones & Electronics', home: 'Home & Appliances', fashion: 'Fashion & Accessories' };
function tokens(value) {
  return new Set((normalizeSearchText(String(value || '').normalize('NFKC')).match(/[\p{L}\p{N}]+/gu) || [])
    .filter(word => word.length >= 2 && !stopWords.has(word)));
}
function suggestMatch(product, requests) {
  const price = Number(product?.price_minor);
  if (!product || product.status !== 'published' || !Number.isFinite(Number(product.stock)) || Number(product.stock) < 1 ||
      (product.marketplace_section && !['products', 'mida'].includes(product.marketplace_section)) ||
      !Number.isSafeInteger(price) || price <= 0 || !Number(product.seller_id)) return null;
  const title = tokens(product.title);
  const condition = ['used_as_new', 'used', 'joutiya'].includes(product.condition) ? 'used' : product.condition;
  const isFood = product.marketplace_section === 'mida';
  const listingCategory = isFood ? foodCategory : categoryByListing[product.category];
  const matches = (requests || []).flatMap(request => {
    const budget = Number(request.budget_max_minor);
    if (request.status !== 'active' || !Number(request.buyer_id) || Number(request.buyer_id) === Number(product.seller_id)) return [];
    if ((request.category === foodCategory) !== isFood) return [];
    if (!Number.isSafeInteger(budget) || budget < 0 || (budget > 0 && price > budget)) return [];
    if (request.preferred_condition !== 'any' && request.preferred_condition !== condition) return [];
    const wanted = [...tokens(request.title)];
    const shared = wanted.filter(word => title.has(word)).length;
    const sameCategory = Boolean(listingCategory && request.category === listingCategory);
    const sameCity = Boolean(request.city && product.origin_city && matchesCity(request.city, product.origin_city));
    const exactSingleTerm = wanted.length === 1 && title.size === 1 && shared === 1 && sameCategory && sameCity;
    if (shared < 2 && !exactSingleTerm) return [];
    return [{ request, score: shared * 4 + Number(sameCategory) * 2 + Number(sameCity) }];
  });
  matches.sort((a, b) => b.score - a.score || Number(b.request.id) - Number(a.request.id));
  return matches[0]?.request || null;
}
module.exports = { suggestMatch };

'use strict';

// Suggestions are deliberately conservative: a match is not a promise of availability.
const stopWords = new Set(['the', 'and', 'for', 'with', 'une', 'des', 'les', 'pour', 'avec', 'من', 'في', 'على']);
function tokens(value) {
  return new Set((String(value || '').normalize('NFKC').toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) || [])
    .filter(word => word.length >= 2 && !stopWords.has(word)));
}
function suggestMatch(product, requests) {
  const price = Number(product?.price_minor);
  if (!product || product.status !== 'published' || !Number.isFinite(Number(product.stock)) || Number(product.stock) < 1 ||
      (product.marketplace_section && product.marketplace_section !== 'products') ||
      !Number.isSafeInteger(price) || price <= 0 || !Number(product.seller_id)) return null;
  const title = tokens(product.title);
  const condition = ['used_as_new', 'used', 'joutiya'].includes(product.condition) ? 'used' : product.condition;
  const matches = (requests || []).filter(request => {
    const budget = Number(request.budget_max_minor);
    if (request.status !== 'active' || !Number(request.buyer_id) || Number(request.buyer_id) === Number(product.seller_id)) return false;
    if (!Number.isSafeInteger(budget) || budget < 0 || (budget > 0 && price > budget)) return false;
    if (request.preferred_condition !== 'any' && request.preferred_condition !== condition) return false;
    return [...tokens(request.title)].filter(word => title.has(word)).length >= 2;
  });
  return matches.sort((a, b) => Number(b.id) - Number(a.id))[0] || null;
}
module.exports = { suggestMatch };

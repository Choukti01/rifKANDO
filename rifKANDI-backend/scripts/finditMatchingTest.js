'use strict';
const assert = require('node:assert/strict');
const { suggestMatch } = require('../src/services/finditMatchingService');
const product = { id: 1, seller_id: 2, title: 'HP laptop portable', price_minor: 230000, stock: 1, status: 'published', condition: 'used_as_new' };
const request = { id: 7, buyer_id: 3, title: 'HP laptop portable', budget_max_minor: 250000, preferred_condition: 'used', status: 'active' };
assert.equal(suggestMatch(product, [request]), request);
for (const bad of [
  { ...request, status: 'cancelled' },
  { ...request, buyer_id: 2 },
  { ...request, budget_max_minor: 200000 },
  { ...request, preferred_condition: 'new' },
  { ...request, title: 'portable phone' },
]) assert.equal(suggestMatch(product, [bad]), null);
assert.equal(suggestMatch({ ...product, stock: 0 }, [request]), null);
assert.equal(suggestMatch({ ...product, status: 'draft' }, [request]), null);
assert.equal(suggestMatch({ ...product, stock: undefined }, [request]), null);
assert.equal(suggestMatch({ ...product, marketplace_section: 'food_market' }, [request]), null);
assert.equal(suggestMatch(product, [{ ...request, budget_max_minor: 0 }]).id, request.id);
assert.equal(suggestMatch(product, [{ ...request, title: 'HP laptop' }]).id, request.id);
assert.equal(suggestMatch({ ...product, title: 'هاتف سامسونج' }, [{ ...request, title: 'أبحث عن هاتف سامسونج' }]).id, request.id);
assert.equal(suggestMatch({ ...product, price_minor: NaN }, [request]), null);
assert.equal(suggestMatch(product, [{ ...request, budget_max_minor: -1 }]), null);
assert.equal(suggestMatch(product, [{ ...request, id: 8 }, request]).id, 8);
assert.equal(suggestMatch(product, [{ ...request, title: 'هاتف سامسونج مستعمل' }]), null);
const food = { ...product, title: 'Huile d’olive', marketplace_section: 'mida', origin_city: 'Tanger', condition: 'new' };
const foodRequest = { ...request, title: "Huile d'olive", category: 'Food & Local Products', city: 'طنجة', preferred_condition: 'any' };
assert.equal(suggestMatch(food, [foodRequest, { ...foodRequest, id: 99, city: 'Rabat' }]), foodRequest, 'city aliases give priority to a nearby request');
assert.equal(suggestMatch(food, [{ ...foodRequest, category: 'Other' }]), null);
assert.equal(suggestMatch({ ...food, marketplace_section: 'products' }, [foodRequest]), null);
assert.equal(suggestMatch({ ...food, title: 'Miel' }, [{ ...foodRequest, title: 'Miel' }]).id, foodRequest.id);
console.log('FINDit conservative matching tests passed.');

import { expect, it } from 'vitest';
import { isValidCatalogSearchResponse } from './catalogResponse';

it('recognizes a successful empty search without conflating a failed or malformed request', () => {
  const response = { success: true, products: [], pagination: { total: '0' } };
  expect(isValidCatalogSearchResponse(response)).toBe(true);
  expect(isValidCatalogSearchResponse({ ...response, success: false })).toBe(false);
  expect(isValidCatalogSearchResponse({ ...response, pagination: { total: null } })).toBe(false);
  expect(isValidCatalogSearchResponse({ ...response, products: [{ id: 5 }] })).toBe(false);
  expect(isValidCatalogSearchResponse({ ...response, products: [null], pagination: { total: 1 } })).toBe(false);
  expect(isValidCatalogSearchResponse({ ...response, products: [{ id: '5', title: 'Huile d’olive' }], pagination: { total: 1 } })).toBe(true);
});

export function isValidCatalogSearchResponse(data) {
  const rawTotal = data?.pagination?.total;
  const total = Number(rawTotal);
  return data?.success === true && Array.isArray(data.products) &&
    (typeof rawTotal === 'number' || (typeof rawTotal === 'string' && /^\d+$/.test(rawTotal))) &&
    Number.isSafeInteger(total) && total >= data.products.length &&
    data.products.every(item => item && ['number', 'string'].includes(typeof item.id) &&
      Number.isSafeInteger(Number(item.id)) && Number(item.id) > 0 &&
      typeof item.title === 'string' && item.title.trim());
}

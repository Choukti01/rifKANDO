const active = new Set(['pending_confirmation', 'confirmed', 'shipped']);
const cancelled = new Set(['cancelled', 'refused', 'returned']);

export function formatCodMinor(minor, language = 'en') {
  const locale = language.startsWith('ar') ? 'ar-MA' : language.startsWith('fr') ? 'fr-MA' : 'en-MA';
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'MAD', currencyDisplay: 'code' }).format(minor / 100);
}

function parseAmount(value) {
  if (typeof value !== 'number' && (typeof value !== 'string' || value.trim() === '')) return null;
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

export function readMinor(minor, decimal) {
  const stored = parseAmount(minor);
  if (stored !== null) return Number.isSafeInteger(stored) ? stored : null;
  const legacy = parseAmount(decimal);
  const converted = legacy === null ? null : Math.round(legacy * 100);
  return Number.isSafeInteger(converted) ? converted : null;
}

export function getCodParcelPrice(parcel) {
  if (cancelled.has(parcel.status)) return { state: 'notPayable' };
  if (active.has(parcel.status) && ['delivered', 'refused', 'returned'].includes(parcel.delivery_report_outcome)) return { state: 'underReview' };
  if (!active.has(parcel.status) && parcel.status !== 'delivered') return { state: 'unavailable' };
  if (!parcel.delivery_fee_quoted_at) return { state: parcel.status === 'delivered' ? 'unavailable' : 'pending' };

  const fee = readMinor(parcel.customer_delivery_fee_minor, parcel.customer_delivery_fee);
  const total = readMinor(parcel.expected_cod_amount_minor, parcel.expected_cod_amount);
  if (fee === null || total === null || total < fee) return { state: 'unavailable' };
  return { state: parcel.status === 'delivered' ? 'historical' : 'quoted', fee, total };
}

export function getCodOrderPrice(fulfillments) {
  if (fulfillments.length === 0) return { state: 'unavailable' };
  const prices = fulfillments.map(getCodParcelPrice);
  if (prices.every(price => price.state === 'notPayable')) return { state: 'notPayable' };
  // A mix of paid, closed, or disputed parcels is not one payable amount.
  if (prices.some(price => ['historical', 'notPayable', 'underReview'].includes(price.state))) return { state: 'perParcel' };
  if (prices.some(price => price.state === 'unavailable')) return { state: 'unavailable' };
  if (prices.some(price => price.state === 'pending')) return { state: 'pending' };
  const fee = prices.reduce((sum, price) => sum + price.fee, 0);
  const total = prices.reduce((sum, price) => sum + price.total, 0);
  return Number.isSafeInteger(fee) && Number.isSafeInteger(total) ? { state: 'quoted', fee, total } : { state: 'unavailable' };
}

export function getItemsSubtotal(items) {
  if (!items?.length) return null;
  let sum = 0;
  for (const item of items) {
    const price = readMinor(item.price_minor, item.price);
    const quantity = parseAmount(item.quantity);
    if (price === null || !Number.isSafeInteger(quantity) || quantity < 1) return null;
    sum += price * quantity;
    if (!Number.isSafeInteger(sum)) return null;
  }
  return sum;
}

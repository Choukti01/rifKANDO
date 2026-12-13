import { getCodParcelPrice } from './codPricing';

const closed = new Set(['cancelled', 'returned', 'refused']);
const reported = new Set(['delivered', 'returned', 'refused']);

export function codTimestamp(value) {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(value)) {
    return Date.parse(`${value.replace(' ', 'T')}Z`);
  }
  return value ? Date.parse(value) : NaN;
}

export function sellerCodStep(order, now = Date.now()) {
  const status = order.fulfillment_status;
  if (closed.has(status) || order.settlement_status === 'void') return { group: 'closed', step: 'closed', owner: 'none' };
  if (status === 'pending_confirmation') {
    const deadline = codTimestamp(order.confirmation_expires_at);
    if (Number.isFinite(deadline) && deadline <= now) return { group: 'waiting', step: 'expired', owner: 'operations' };
    return { group: 'action', step: 'confirm', owner: 'seller', deadline };
  }
  if (status === 'confirmed' && !order.delivery_partner_pickup_at) {
    if (!order.delivery_partner_contacted_at) return { group: 'action', step: 'pickup', owner: 'seller' };
    return { group: 'waiting', step: order.delivery_fee_quoted_at && order.delivery_deadline_at ? 'handoff' : 'quote', owner: 'operations' };
  }
  if (status === 'shipped' || (status === 'confirmed' && order.delivery_partner_pickup_at)) {
    if (reported.has(order.delivery_report_outcome)) return { group: 'waiting', step: 'review', owner: 'finance' };
    return { group: 'waiting', step: 'delivery', owner: 'operations' };
  }
  if (status === 'delivered') {
    if (order.seller_payout_status === 'paid') return { group: 'closed', step: 'paid', owner: 'none' };
    if (order.commission_payment_status === 'due') return { group: 'waiting', step: 'legacy', owner: 'finance' };
    if (order.seller_payout_status === 'due') return { group: 'waiting', step: 'payout', owner: 'finance' };
    if (order.settlement_status === 'awaiting_remittance') return { group: 'waiting', step: 'remittance', owner: 'operations' };
    if (order.settlement_status === 'settled') return { group: 'closed', step: 'closed', owner: 'none' };
  }
  return { group: 'waiting', step: 'check', owner: 'none' };
}

export function sellerCodQueue(orders, now = Date.now()) {
  const rank = { action: 0, waiting: 1, closed: 2 };
  return orders.map(order => ({ order, ...sellerCodStep(order, now) })).sort((a, b) => {
    const groupOrder = rank[a.group] - rank[b.group];
    if (groupOrder || a.group !== 'action') return groupOrder;
    if (a.step !== b.step) return a.step === 'confirm' ? -1 : 1;
    return (Number.isFinite(a.deadline) ? a.deadline : Infinity) - (Number.isFinite(b.deadline) ? b.deadline : Infinity) || 0;
  });
}

export function sellerCodBuyerPrice(order) {
  return getCodParcelPrice({ ...order, status: order.fulfillment_status });
}

import { describe, expect, it } from 'vitest';
import { codTimestamp, sellerCodBuyerPrice, sellerCodQueue, sellerCodStep } from './sellerCodQueue';

const now = Date.parse('2026-12-13T12:00:00Z');
const order = (fulfillment_status, fields = {}) => ({ fulfillment_status, ...fields });

describe('seller COD follow-up', () => {
  it('sorts confirm-by deadlines before pickup and keeps expired orders out of the action queue', () => {
    const orders = [order('confirmed'), order('delivered'), order('pending_confirmation', { confirmation_expires_at: '2026-12-13 15:00:00' }), order('pending_confirmation', { confirmation_expires_at: '2026-12-13 12:00:00' }), order('pending_confirmation', { confirmation_expires_at: '2026-12-13 13:00:00' })];
    expect(codTimestamp('2026-12-13 12:00:00')).toBe(now);
    expect(sellerCodQueue(orders, now).map(({ order: row }) => orders.indexOf(row))).toEqual([4, 2, 0, 1, 3]);
    expect(sellerCodStep(orders[3], now)).toMatchObject({ group: 'waiting', step: 'expired' });
  });

  it.each([
    ['confirmed', { delivery_partner_contacted_at: 'set' }, 'quote', 'operations'],
    ['confirmed', { delivery_partner_contacted_at: 'set', delivery_fee_quoted_at: 'set', delivery_deadline_at: 'set' }, 'handoff', 'operations'],
    ['shipped', { delivery_report_outcome: 'returned' }, 'review', 'finance'],
    ['delivered', { settlement_status: 'awaiting_remittance' }, 'remittance', 'operations'],
    ['delivered', { seller_payout_status: 'due' }, 'payout', 'finance'],
    ['delivered', { seller_payout_status: 'paid' }, 'paid', 'none'],
    ['cancelled', {}, 'closed', 'none'],
    ['unrecognized', {}, 'check', 'none'],
  ])('assigns the right next step for %s (%j)', (status, fields, step, owner) => {
    expect(sellerCodStep(order(status, fields), now)).toMatchObject({ step, owner });
  });

  it('does not present stored estimates as a payable amount or drop a valid zero delivery fee', () => {
    const fields = { expected_cod_amount_minor: 12000, customer_delivery_fee_minor: 0 };
    expect(sellerCodBuyerPrice(order('confirmed', fields))).toEqual({ state: 'pending' });
    expect(sellerCodBuyerPrice(order('confirmed', { ...fields, delivery_fee_quoted_at: 'set' }))).toEqual({ state: 'quoted', total: 12000, fee: 0 });
    expect(sellerCodBuyerPrice(order('returned', fields))).toEqual({ state: 'notPayable' });
  });
});

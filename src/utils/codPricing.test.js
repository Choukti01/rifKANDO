import { describe, expect, it } from 'vitest';
import { getCodOrderPrice, getCodParcelPrice, getItemsSubtotal } from './codPricing';

const quoted = { status: 'confirmed', delivery_fee_quoted_at: '2026-12-07T12:00:00Z', customer_delivery_fee_minor: 2500, expected_cod_amount_minor: 10500 };
const pending = { ...quoted, delivery_fee_quoted_at: null, customer_delivery_fee_minor: 0, expected_cod_amount_minor: 8000 };

describe('buyer COD price display rules', () => {
  it('does not treat a pre-quote amount or placeholder fee as a quote', () => {
    expect(getCodParcelPrice(pending)).toEqual({ state: 'pending' });
    expect(getCodOrderPrice([quoted, pending])).toEqual({ state: 'pending' });
  });

  it('shows a confirmed zero fee and adds fully quoted parcels in centimes', () => {
    const free = { ...quoted, customer_delivery_fee_minor: '0', expected_cod_amount_minor: '10002' };
    expect(getCodParcelPrice(free)).toEqual({ state: 'quoted', fee: 0, total: 10002 });
    expect(getCodOrderPrice([quoted, free])).toEqual({ state: 'quoted', fee: 2500, total: 20502 });
  });

  it('never substitutes a whole-order total for a missing parcel amount', () => {
    expect(getCodParcelPrice({ ...quoted, expected_cod_amount_minor: null })).toEqual({ state: 'unavailable' });
    expect(getCodParcelPrice({ ...quoted, expected_cod_amount_minor: -1 })).toEqual({ state: 'unavailable' });
    expect(getCodOrderPrice([])).toEqual({ state: 'unavailable' });
  });

  it('does not present delivered, refused, returned or cancelled parcels as a new payment due', () => {
    const delivered = { ...quoted, status: 'delivered' };
    expect(getCodParcelPrice(delivered)).toEqual({ state: 'historical', fee: 2500, total: 10500 });
    expect(getCodOrderPrice([quoted, delivered])).toEqual({ state: 'perParcel' });
    const closed = ['cancelled', 'refused', 'returned'].map(status => ({ ...quoted, status }));
    expect(getCodOrderPrice(closed)).toEqual({ state: 'notPayable' });
    expect(getCodParcelPrice({ ...quoted, status: 'shipped', delivery_report_outcome: 'refused' })).toEqual({ state: 'underReview' });
    expect(getCodParcelPrice({ ...quoted, status: 'shipped', delivery_report_outcome: 'delivered' })).toEqual({ state: 'underReview' });
  });

  it('computes items independently of delivery and never invents a subtotal', () => {
    expect(getItemsSubtotal([{ price_minor: '116', quantity: 3 }, { price: '0.10', quantity: '1' }])).toBe(358);
    expect(getItemsSubtotal([{ price: null, quantity: 1 }])).toBeNull();
    expect(getItemsSubtotal([{ price: '15', quantity: 0 }])).toBeNull();
    expect(getItemsSubtotal([])).toBeNull();
  });
});

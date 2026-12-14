import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CheckCircleIcon, ChatBubbleLeftRightIcon, ClockIcon, CubeIcon, TruckIcon, XCircleIcon } from '@heroicons/react/24/outline';
import api from '../../../services/api';
import { useTranslation } from 'react-i18next';
import { formatCodMinor, readMinor } from '../../../utils/codPricing';
import { codTimestamp, sellerCodBuyerPrice, sellerCodQueue } from '../../../utils/sellerCodQueue';
import './sellerCodQueue.css';

const statusConfig = (t) => ({
  pending_confirmation: { label: t('sellerCod.statuses.pending_confirmation'), icon: ClockIcon, tone: 'amber' },
  confirmed: { label: t('sellerCod.statuses.confirmed'), icon: ChatBubbleLeftRightIcon, tone: 'blue' },
  shipped: { label: t('sellerCod.statuses.shipped'), icon: TruckIcon, tone: 'violet' },
  delivered: { label: t('sellerCod.statuses.delivered'), icon: CheckCircleIcon, tone: 'emerald' },
  refused: { label: t('sellerCod.statuses.refused'), icon: XCircleIcon, tone: 'red' },
  returned: { label: t('sellerCod.statuses.returned'), icon: XCircleIcon, tone: 'red' },
  cancelled: { label: t('sellerCod.statuses.cancelled'), icon: XCircleIcon, tone: 'slate' },
});

const formatDate = (value, locale, withTime = true) => {
  const timestamp = codTimestamp(value);
  if (!Number.isFinite(timestamp)) return '';
  return new Date(timestamp).toLocaleString(locale, { dateStyle: 'medium', ...(withTime ? { timeStyle: 'short' } : {}), timeZone: 'Africa/Casablanca' });
};

const filters = ['all', 'action', 'waiting', 'closed'];

const SellerOrders = () => {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const filter = filters.includes(params.get('view')) ? params.get('view') : 'all';
  const locale = i18n.resolvedLanguage || i18n.language || 'en';
  const q = key => t(`sellerCodQueue.${key}`);
  const [orders, setOrders] = useState([]);
  const [partner, setPartner] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [updating, setUpdating] = useState(null);
  const [confirmCancel, setConfirmCancel] = useState(null);
  const [now, setNow] = useState(Date.now);
  const requestRef = useRef(null);
  const actionRef = useRef(false);

  const loadOrders = useCallback(async () => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    const { signal } = controller;
    setRefreshing(true);
    setConfirmCancel(null);
    void api.get('/seller/cod-delivery-partner', { signal }).then(({ data }) => {
      if (!signal.aborted) setPartner(data?.partner || null);
    }).catch(() => { if (!signal.aborted) setPartner(null); });
    try {
      const { data } = await api.get('/seller/orders', { signal });
      if (signal.aborted) return;
      if (!Array.isArray(data?.orders)) throw new Error('Invalid orders response');
      setOrders(data.orders);
      setNow(Date.now());
      setFailed(false);
    } catch {
      if (!signal.aborted) setFailed(true);
    } finally {
      if (!signal.aborted) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadOrders(); }, 0);
    const tick = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => { window.clearTimeout(timer); window.clearInterval(tick); requestRef.current?.abort(); };
  }, [loadOrders]);

  const performAction = async (order, action) => {
    if (actionRef.current || refreshing || failed) return;
    actionRef.current = true;
    const fulfillmentId = order.fulfillment_id;
    setUpdating(fulfillmentId);
    setConfirmCancel(null);
    try {
      await api.patch(`/seller/cod-fulfillments/${fulfillmentId}`, { action });
      toast.success({
        confirm: t('sellerCod.confirmedSuccess'),
        request_handoff: t('sellerCod.pickupRecorded'),
        cancel: t('sellerCod.cancelledSuccess'),
      }[action] || t('sellerCod.updatedSuccess'));
      await loadOrders();
    } catch {
      toast.error(t('sellerCod.updateFailed'));
      await loadOrders();
    } finally {
      actionRef.current = false;
      setUpdating(null);
    }
  };

  const sellerWhatsAppLink = (order) => {
    if (!/^\d{7,15}$/.test(partner?.whatsappNumber || '')) return null;
    const message = t('sellerCod.whatsAppMessage', { name: partner.name, order: order.order_number, item: order.item_title || t('sellerCod.productOrder') });
    return `https://wa.me/${partner.whatsappNumber}?text=${encodeURIComponent(message)}`;
  };

  const money = (value) => value === null ? t('codPricing.unavailable') : formatCodMinor(value, locale);
  const statuses = statusConfig(t);
  const queue = sellerCodQueue(orders, now);
  const counts = { all: queue.length, action: 0, waiting: 0, closed: 0 };
  for (const entry of queue) counts[entry.group] += 1;
  const visible = filter === 'all' ? queue : queue.filter(entry => entry.group === filter);
  const actionsDisabled = refreshing || failed || updating !== null;
  if (loading) return <div className="seller-orders-loading" aria-label={t('sellerCod.loading')} />;

  return (
    <section className="seller-cod-orders">
      <header className="seller-cod-orders__header">
        <div>
          <span className="seller-cod-orders__eyebrow">{t('sellerCod.eyebrow')}</span>
          <h2>{t('sellerCod.title')}</h2>
          <p>{t('sellerCod.lead')}</p>
        </div>
        <button type="button" className="seller-cod-order__button seller-cod-order__button--quiet" disabled={refreshing || updating !== null} onClick={loadOrders}>{q('refresh')}</button>
      </header>

      {failed && <p role="alert" className="seller-cod-order__next">{q('refreshFailed')}</p>}
      {orders.length > 0 && <div role="group" aria-label={q('filter')} className="seller-cod-order__filters">
        {filters.map(value => <button type="button" key={value} aria-pressed={filter === value} onClick={() => {
          setConfirmCancel(null);
          setParams(current => {
            const next = new URLSearchParams(current);
            if (value === 'all') next.delete('view'); else next.set('view', value);
            return next;
          }, { replace: true });
        }}>{q(value)} <bdi>{counts[value].toLocaleString(locale)}</bdi></button>)}
      </div>}
      {!failed && orders.length === 0 ? (
        <div className="seller-cod-orders__empty"><CubeIcon aria-hidden="true" /><h3>{t('sellerCod.emptyTitle')}</h3><p>{t('sellerCod.emptyText')}</p></div>
      ) : (
        <div className="seller-cod-orders__list" aria-busy={refreshing}>
          {!failed && !visible.length && <p className="seller-cod-orders__empty">{q('noResults')}</p>}
          {visible.map(({ order, group, step, owner }) => {
            const config = statuses[order.fulfillment_status] || { label: t('codPricing.unavailable'), icon: ClockIcon, tone: 'slate' };
            const StatusIcon = config.icon;
            const isBusy = updating === order.fulfillment_id;
            const buyerPrice = sellerCodBuyerPrice(order);
            const payout = money(readMinor(order.seller_amount_minor, order.seller_amount));
            const confirmBy = formatDate(order.confirmation_expires_at, locale);
            const deadline = formatDate(order.delivery_deadline_at, locale);
            const whatsapp = step === 'pickup' ? sellerWhatsAppLink(order) : null;
            const canCancel = step === 'confirm' || (order.fulfillment_status === 'confirmed' && !order.delivery_partner_pickup_at);
            return (
              <article className="seller-cod-order" key={order.fulfillment_id}>
                <div className="seller-cod-order__topline">
                  <div><div className="seller-cod-order__meta"><strong>{order.order_number}</strong>{order.fulfillment_source === 'findit' && <span className="seller-cod-order__findit">{t('findit.navigation')}</span>}</div><p>{order.item_title || t('sellerCod.productOrder')} · {order.buyer_name || t('sellerCod.customer')}</p></div>
                  <span className={`seller-cod-order__status seller-cod-order__status--${config.tone}`}><StatusIcon aria-hidden="true" /> {config.label}</span>
                </div>

                <dl className="seller-cod-order__amounts"><div><dt>{t(buyerPrice.state === 'historical' ? 'codPricing.orderAmount' : 'sellerCod.buyerPays')}</dt><dd>{['quoted', 'historical'].includes(buyerPrice.state) ? money(buyerPrice.total) : t(`codPricing.${buyerPrice.state}`)}</dd></div><div><dt>{t('sellerCod.payout')}</dt><dd>{buyerPrice.state === 'notPayable' || order.settlement_status === 'void' ? t('codPricing.notPayable') : payout}</dd></div><div><dt>{t('sellerCod.created')}</dt><dd>{formatDate(order.created_at, locale, false) || t('codPricing.unavailable')}</dd></div></dl>

                <div className={`seller-cod-order__next is-${group}`}><strong>{q('next')}{owner !== 'none' && <> · {q(owner)}</>}</strong><p>{q(step === 'closed' ? 'closedStep' : step)}</p></div>

                {step === 'confirm' && confirmBy && <p className="seller-cod-order__tracking">{t('sellerCod.confirmBy', { date: confirmBy })}</p>}
                {step === 'confirm' && <div className="seller-cod-order__actions seller-cod-order__actions--spaced"><button type="button" className="seller-cod-order__button seller-cod-order__button--primary" disabled={actionsDisabled || confirmCancel === order.fulfillment_id} onClick={() => performAction(order, 'confirm')}>{isBusy ? t('sellerCod.saving') : t('sellerCod.confirmOrder')}</button></div>}

                {step === 'pickup' && (
                  <aside className="seller-cod-order__partner">
                    <div><span>{t('sellerCod.deliveryPartner')}</span>{whatsapp ? <><h3>{partner.name}</h3><p>{t('sellerCod.contactPartner', { name: partner.name, network: partner.carrierNetwork })}</p></> : <p>{q('partnerUnavailable')}</p>}</div>
                    <div className="seller-cod-order__partner-actions">{whatsapp && <a href={whatsapp} target="_blank" rel="noreferrer">{t('sellerCod.openWhatsApp')}</a>}<button type="button" className="seller-cod-order__button seller-cod-order__button--primary" disabled={actionsDisabled || confirmCancel === order.fulfillment_id} onClick={() => performAction(order, 'request_handoff')}>{isBusy ? t('sellerCod.saving') : q('recordPickup')}</button></div>
                  </aside>
                )}
                {canCancel && (confirmCancel === order.fulfillment_id ? <div className="seller-cod-order__next" role="group" aria-label={q('cancelTitle')}>
                  <strong>{q('cancelTitle')}</strong><p>{q('cancelLead')}</p>
                  <div className="seller-cod-order__actions seller-cod-order__actions--spaced">
                    <button type="button" className="seller-cod-order__button seller-cod-order__button--quiet" onClick={() => setConfirmCancel(null)}>{q('keep')}</button>
                    <button type="button" className="seller-cod-order__button seller-cod-order__button--danger" disabled={actionsDisabled} onClick={() => performAction(order, 'cancel')}>{t('sellerCod.cancelOrder')}</button>
                  </div>
                </div> : <div className="seller-cod-order__actions seller-cod-order__actions--spaced"><button type="button" className="seller-cod-order__button seller-cod-order__button--quiet" disabled={actionsDisabled} onClick={() => setConfirmCancel(order.fulfillment_id)}>{t(step === 'confirm' ? 'sellerCod.cancelOrder' : 'sellerCod.cancelBeforePickup')}</button></div>)}

                {order.carrier_name && order.tracking_number && <p className="seller-cod-order__tracking">{t('sellerCod.deliveryNetwork')}: <strong>{order.carrier_name}</strong> · {t('sellerCod.tracking')}: <strong>{order.tracking_number}</strong></p>}
                {deadline && group !== 'closed' && <p className="seller-cod-order__tracking">{t('sellerCod.deadline', { date: deadline })}</p>}
                {step === 'payout' && <p className="seller-cod-order__payout">{t('sellerCod.payoutDue', { amount: payout })}</p>}
                {step === 'paid' && order.seller_payout_reference && <p className="seller-cod-order__payout is-paid">{t('sellerCod.payoutPaid', { amount: payout, reference: order.seller_payout_reference })}</p>}
                {order.settlement_status === 'void' && <p className="seller-cod-order__void">{t('sellerCod.void')}</p>}
              </article>
            );
          })}
        </div>
      )}

      <style>{`
        .seller-cod-orders { color:#10233f; }.seller-orders-loading { width:2.25rem;height:2.25rem;margin:4rem auto;border:3px solid #d9e5f2;border-top-color:#168dd9;border-radius:50%;animation:sellerCodSpin .8s linear infinite; } @keyframes sellerCodSpin { to { transform:rotate(360deg); } }.seller-cod-orders__header { display:flex;justify-content:space-between;gap:1rem;align-items:flex-start;margin-bottom:1.5rem; }.seller-cod-orders__eyebrow { color:#168dd9;font-size:.75rem;font-weight:800;letter-spacing:.09em;text-transform:uppercase; }.seller-cod-orders h2 { margin:.25rem 0 .35rem;font-size:1.6rem; }.seller-cod-orders__header p { max-width:48rem;margin:0;color:#5a6d82;line-height:1.55; }.seller-cod-orders__count { padding:.45rem .7rem;background:#e9f6ff;color:#0877bf;border-radius:999px;font-weight:700;white-space:nowrap; }.seller-cod-orders__list { display:grid;gap:1rem; }.seller-cod-order { padding:1.2rem;background:#fff;border:1px solid #dbe6ef;border-radius:1rem;box-shadow:0 .5rem 1.5rem rgba(16,35,63,.05); }.seller-cod-order__topline { display:flex;justify-content:space-between;gap:1rem;align-items:flex-start; }.seller-cod-order__meta { display:flex;gap:.55rem;align-items:center;flex-wrap:wrap; }.seller-cod-order__meta strong { color:#10233f; }.seller-cod-order__topline p { margin:.35rem 0 0;color:#64748b; }.seller-cod-order__findit { padding:.2rem .45rem;border-radius:999px;background:#e9f6ff;color:#0877bf;font-size:.7rem;font-weight:800; }.seller-cod-order__status { display:inline-flex;gap:.35rem;align-items:center;padding:.38rem .56rem;border-radius:999px;font-size:.78rem;font-weight:700;white-space:nowrap; }.seller-cod-order__status svg { width:1rem;height:1rem; }.seller-cod-order__status--amber { background:#fff4d6;color:#a65f00; }.seller-cod-order__status--blue { background:#e9f6ff;color:#0877bf; }.seller-cod-order__status--violet { background:#f1edff;color:#6542bd; }.seller-cod-order__status--emerald { background:#e7f8f0;color:#087f52; }.seller-cod-order__status--red { background:#fff0f0;color:#b42318; }.seller-cod-order__status--slate { background:#eef2f6;color:#526477; }.seller-cod-order__amounts { display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.75rem;padding:1rem 0;margin:1rem 0;border-block:1px solid #edf2f6; }.seller-cod-order__amounts dt { color:#6b7b8d;font-size:.76rem; }.seller-cod-order__amounts dd { margin:.25rem 0 0;font-weight:800;color:#172d4b; }.seller-cod-order__actions { display:flex;gap:.65rem;flex-wrap:wrap; }.seller-cod-order__button,.seller-cod-order__partner-actions a { min-height:2.55rem;padding:.55rem .85rem;border-radius:.55rem;font-weight:750;cursor:pointer;border:1px solid transparent;text-decoration:none;display:inline-flex;align-items:center;justify-content:center; }.seller-cod-order__button:disabled { opacity:.6;cursor:wait; }.seller-cod-order__button--primary,.seller-cod-order__partner-actions a { background:#168dd9;color:#fff; }.seller-cod-order__button--primary:hover:not(:disabled),.seller-cod-order__partner-actions a:hover { background:#0877bf; }.seller-cod-order__button--quiet { background:#fff;color:#526477;border-color:#cddbe7; }.seller-cod-order__partner { display:flex;justify-content:space-between;gap:1rem;margin-top:1rem;padding:1rem;border:1px solid #b7dff6;border-radius:.8rem;background:#f3faff; }.seller-cod-order__partner span { color:#0877bf;font-size:.72rem;font-weight:800;letter-spacing:.07em;text-transform:uppercase; }.seller-cod-order__partner h3 { margin:.25rem 0;font-size:1rem; }.seller-cod-order__partner p { max-width:42rem;margin:.25rem 0;color:#4d6680;line-height:1.45; }.seller-cod-order__partner-actions { display:flex;align-items:center;gap:.55rem;flex-wrap:wrap;align-content:center; }.seller-cod-order__partner-confirmed { display:flex;align-items:center;gap:.45rem;color:#087f52 !important;font-weight:700; }.seller-cod-order__partner-confirmed svg { width:1.1rem; }.seller-cod-order__tracking,.seller-cod-order__payout,.seller-cod-order__legacy,.seller-cod-order__void { margin:1rem 0 0;color:#42556d;font-size:.9rem;line-height:1.5; }.seller-cod-order__payout { padding:.8rem;border-radius:.65rem;background:#f6fbff;color:#1a4a70; }.seller-cod-order__payout.is-paid { background:#e7f8f0;color:#087f52; }.seller-cod-order__legacy { color:#a65f00; }.seller-cod-order__void { color:#b42318; }.seller-cod-orders__empty { padding:3rem 1rem;text-align:center;background:#fff;border:1px dashed #c9d8e5;border-radius:1rem;color:#65758a; }.seller-cod-orders__empty svg { width:2.5rem;color:#168dd9; }.seller-cod-orders__empty h3 { color:#172d4b;margin:.75rem 0 .25rem; }.seller-cod-orders__empty p { margin:0; } @media(max-width:640px){.seller-cod-orders__header,.seller-cod-order__topline,.seller-cod-order__partner { flex-direction:column; }.seller-cod-orders__count { align-self:flex-start; }.seller-cod-order__amounts { grid-template-columns:1fr 1fr; }.seller-cod-order__amounts div:last-child { grid-column:span 2; }.seller-cod-order__button,.seller-cod-order__partner-actions,.seller-cod-order__partner-actions a { width:100%; }.seller-cod-order__partner-actions { align-items:stretch; }}
      `}</style>
    </section>
  );
};

export default SellerOrders;

import { useTranslation } from 'react-i18next';
import { formatCodMinor, getCodOrderPrice, getItemsSubtotal } from '../../utils/codPricing';
import './codPriceSummary.css';

export default function CodPriceSummary({ subtotal, order, explain = true }) {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage || i18n.language;
  const price = order ? getCodOrderPrice(order.fulfillments || []) : { state: 'pending' };
  const itemsMinor = order ? getItemsSubtotal(order.items) : Math.round(subtotal * 100);
  const amount = value => value === null || !Number.isSafeInteger(value) ? t('codPricing.unavailable') : formatCodMinor(value, language);
  const stateLabel = t(`codPricing.${price.state === 'quoted' ? 'finalAmount' : price.state}`);

  return <div className="cod-price-summary">
    <dl>
      <div><dt>{t('codPricing.itemsSubtotal')}</dt><dd>{amount(itemsMinor)}</dd></div>
      <div><dt>{t('codPricing.deliveryFee')}</dt><dd>{price.state === 'quoted' ? amount(price.fee) : stateLabel}</dd></div>
      <div className="cod-price-summary__final">
        <dt>{t('codPricing.finalAmount')}</dt>
        <dd>{price.state === 'quoted' ? amount(price.total) : price.state === 'pending' ? t('codPricing.notYetKnown') : stateLabel}</dd>
      </div>
    </dl>
    {explain && price.state === 'pending' && <p><strong>{t('codPricing.noAdvance')}</strong> {t('codPricing.quoteExplanation')}</p>}
  </div>;
}

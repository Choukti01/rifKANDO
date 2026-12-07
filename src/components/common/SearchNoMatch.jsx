import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import './catalogDiscovery.css';

export default function SearchNoMatch() {
  const { t } = useTranslation();
  return <section className="catalog-search-empty" aria-live="polite">
    <h2>{t('catalogDiscovery.noMatch')}</h2>
    <p>{t('catalogDiscovery.nextStep')}</p>
    <Link className="btn btn-primary" to="/findit">{t('catalogDiscovery.ask')}</Link>
  </section>;
}

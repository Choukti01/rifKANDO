import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import './catalogDiscovery.css';
import { finditDraftPath } from '../../utils/finditDiscovery';

export default function SearchNoMatch({ query, section, category, city }) {
  const { t } = useTranslation();
  return <section className="catalog-search-empty" aria-live="polite">
    <h2>{t('catalogDiscovery.noMatch')}</h2>
    <p>{t('catalogDiscovery.nextStep')}</p>
    <Link className="btn btn-primary" to={finditDraftPath({ query, section, category, city })}>{t('catalogDiscovery.ask')}</Link>
  </section>;
}

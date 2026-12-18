import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShieldCheckIcon } from '@heroicons/react/24/outline';
import { getTrustCenterCopy } from '../i18n/trustCenter';
import { getTrustCenterLanguage, getTrustCenterTitle } from '../i18n/trustCenterLabels';
import './trustCenter.css';

const destinations = ['/products', '/food-market', '/findit', '/services', '/courses'];

export default function TrustCenter() {
  const { i18n } = useTranslation();
  const language = getTrustCenterLanguage(i18n.resolvedLanguage || i18n.language);
  const copy = getTrustCenterCopy(language);

  return (
    <div className="trust-center" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <header className="trust-center__header">
        <ShieldCheckIcon aria-hidden="true" />
        <h1>{getTrustCenterTitle(language)}</h1>
        <p>{copy.intro}</p>
      </header>
      <section aria-labelledby="trust-reputation" className="trust-center__panel">
        <h2 id="trust-reputation">{copy.reputation}</h2>
        <p>{copy.explanation}</p>
      </section>
      <section aria-labelledby="trust-sections">
        <h2 id="trust-sections">{copy.sections}</h2>
        <ul className="trust-center__grid">
          {copy.rows.map(([title, body], index) => (
            <li className="trust-center__panel" key={destinations[index]}>
              <h3><Link to={destinations[index]}>{title}</Link></h3>
              <p>{body}</p>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="trust-help" className="trust-center__panel">
        <h2 id="trust-help">{copy.help}</h2>
        <p>{copy.helpText}</p>
        <div className="trust-center__actions">
          <Link to="/contact">{copy.support}</Link>
          <Link to="/seller-guidelines">{copy.seller}</Link>
        </div>
      </section>
    </div>
  );
}

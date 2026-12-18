import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getDiscoveryLocale } from '../../i18n/discovery';

export default function DiscoveryLink({ item, section, className }) {
  const { i18n } = useTranslation();
  const { locale, copy } = getDiscoveryLocale(i18n?.resolvedLanguage || i18n?.language);
  const context = item ? { id: item.id, title: item.title, category: item.category, section } : null;
  return (
    <Link to="/discover" state={context} lang={locale} className={className}>
      {item ? copy.related : copy.title}
    </Link>
  );
}

import { useTranslation } from 'react-i18next';
import { TARIFIT } from '../../i18n/tarifit';
import './tarifitPreview.css';

export default function TarifitPreview() {
  const { i18n, t } = useTranslation();
  if (i18n.language !== TARIFIT) return null;
  return (
    <aside className="tarifit-preview" aria-label="Tarifit language preview" lang="en">
      <strong lang={TARIFIT}>{t('tarifitPreview.greeting')}</strong>
      <span>Tarifit preview. Untranslated text appears in English.</span>
    </aside>
  );
}

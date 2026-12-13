import { useTranslation } from 'react-i18next';
import { TARIFACT_LABEL, TARIFIT } from '../../i18n/tarifit';
import './tarifitPreview.css';

export default function TarifitPreview() {
  const { i18n, t } = useTranslation();
  if (i18n.language !== TARIFIT) return null;
  return (
    <aside className="tarifit-preview" aria-label={`${TARIFACT_LABEL} language preview`} lang="en">
      <strong lang={TARIFIT}>{t('tarifitPreview.greeting')}</strong>
      <span>{TARIFACT_LABEL} preview. Untranslated text appears in English.</span>
    </aside>
  );
}

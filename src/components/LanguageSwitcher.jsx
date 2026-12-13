import React from 'react';
import { useTranslation } from 'react-i18next';
import { TARIFACT_LABEL, TARIFIT } from '../i18n/tarifit';

const LanguageSwitcher = () => {
  const { i18n, t } = useTranslation();
  const currentLang = i18n.language;

  return (
    <div className="language-switcher" role="group" aria-label={t('common.languageSelector')}>
      {[
        { code: 'en', label: t('common.english'), text: 'EN' },
        { code: 'fr', label: t('common.french'), text: 'FR' },
        { code: 'ar', label: t('common.arabic'), text: 'العربية' },
        { code: TARIFIT, label: TARIFACT_LABEL, text: TARIFACT_LABEL },
      ].map(({ code, label, text, title }) => <button key={code} type="button" onClick={() => i18n.changeLanguage(code)} className={`lang-btn ${currentLang === code ? 'active' : ''}`} aria-pressed={currentLang === code} aria-label={label} title={title}>{text}</button>)}
    </div>
  );
};

export default LanguageSwitcher;

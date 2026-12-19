import React, { useEffect, useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckIcon, GlobeAltIcon } from '@heroicons/react/24/outline';
import { localPath, sectionFor } from './seo/sectionLocales';
import { useLocation, useNavigate } from 'react-router-dom';
import { TARIFACT_LABEL, TARIFIT } from '../i18n/tarifit';

const languages = [
  { code: 'en', labelKey: 'common.english', text: 'EN', native: 'English' },
  { code: 'fr', labelKey: 'common.french', text: 'FR', native: 'Français' },
  { code: 'ar', labelKey: 'common.arabic', text: 'العربية', short: 'AR', native: 'العربية' },
  { code: TARIFIT, text: TARIFACT_LABEL, short: 'RIF', native: TARIFACT_LABEL },
];

function useSwitch(i18n) {
  const navigate=useNavigate();
  const {pathname,search,hash}=useLocation();
  return code=>{
    const path=pathname.replace(/\/+$/,'');
    void i18n.changeLanguage(code);
    if(sectionFor(path)) navigate(localPath(path,code)+search+hash,{replace:true});
  };
}

const LanguageSwitcher = () => {
  const { i18n, t } = useTranslation();
  const select=useSwitch(i18n);
  const currentLang = i18n.language;

  return (
    <div className="language-switcher" role="group" aria-label={t('common.languageSelector')}>
      {languages.map(({ code, labelKey, text }) => <button key={code} type="button" onClick={() => select(code)} className={`lang-btn ${currentLang === code ? 'active' : ''}`} aria-pressed={currentLang === code} aria-label={labelKey ? t(labelKey) : text}>{text}</button>)}
    </div>
  );
};

export function MobileLanguageSwitcher({ open, onOpenChange }) {
  const { i18n, t } = useTranslation();
  const select=useSwitch(i18n);
  const panelId = useId();
  const root = useRef(null);
  const trigger = useRef(null);
  const selected = languages.find(({ code }) => code === i18n.language) || languages[0];

  useEffect(() => {
    if (!open) return undefined;
    const dismissOutside = (event) => {
      if (!root.current?.contains(event.target)) onOpenChange(false);
    };
    const handleKey = (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      onOpenChange(false);
      trigger.current?.focus();
    };
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('focusin', dismissOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('focusin', dismissOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open, onOpenChange]);

  return (
    <div ref={root} className="mobile-language-switcher">
      <button ref={trigger} type="button" className="mobile-language-trigger" aria-label={t('common.languageSelector')} aria-expanded={open} aria-controls={panelId} onClick={() => onOpenChange(!open)}>
        <GlobeAltIcon aria-hidden="true" />
        <span aria-hidden="true" dir="ltr">{selected.short || selected.text}</span>
      </button>
      <div id={panelId} hidden={!open} className="mobile-language-panel" role="group" aria-label={t('common.languageSelector')}>
        <p>{t('common.languageSelector')}</p>
        {languages.map(({ code, native }) => (
          <button key={code} type="button" className="mobile-language-option" aria-pressed={selected.code === code} onClick={() => {
            select(code);
            onOpenChange(false);
            trigger.current?.focus();
          }}>
            <span lang={code} dir={code === 'ar' ? 'rtl' : 'ltr'}>{native}</span>
            {selected.code === code && <CheckIcon aria-hidden="true" />}
          </button>
        ))}
      </div>
    </div>
  );
}

export default LanguageSwitcher;

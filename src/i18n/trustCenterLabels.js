const labels = {
  en: 'Trust Center',
  fr: 'Centre de confiance',
  ar: 'مركز الثقة',
};

export function getTrustCenterLanguage(language) {
  const locale = language?.toLowerCase().split('-')[0];
  return Object.hasOwn(labels, locale) ? locale : 'en';
}

export const getTrustCenterTitle = (language) => labels[getTrustCenterLanguage(language)];

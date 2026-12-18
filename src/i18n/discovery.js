const locales = {
  en: {
    title: 'Discover on rifKANDO', intro: 'Explore fresh listings across the marketplace. Suggestions can use the listing you came from and, if you choose, the items you’ve saved.',
    related: 'Discover more like this', saved: 'Use my saved items', pending: 'Loading suggestions…',
    empty: 'Nothing to suggest here yet.', failed: 'This section could not load.', retry: 'Try again',
    browse: 'Browse section', names: ['Products', 'Food Market', 'Services', 'Courses', 'FINDit'],
  },
  fr: {
    title: 'Découvrir sur rifKANDO', intro: 'Explorez les annonces récentes de la marketplace. Les suggestions peuvent tenir compte de l’annonce que vous consultiez et, si vous le souhaitez, de vos favoris.',
    related: 'Voir des annonces similaires', saved: 'Utiliser mes favoris', pending: 'Chargement des suggestions…',
    empty: 'Aucune suggestion pour le moment.', failed: 'Cette rubrique n’a pas pu être chargée.', retry: 'Réessayer',
    browse: 'Voir la rubrique', names: ['Produits', 'Marché alimentaire', 'Services', 'Cours', 'Trouver un produit'],
  },
  ar: {
    title: 'اكتشف ريفكاندو', intro: 'تصفّح أحدث العروض في السوق. يمكن ترتيب الاقتراحات وفق الإعلان الذي كنت تتصفحه، وبحسب العناصر التي حفظتها إذا اخترت ذلك.',
    related: 'اكتشف عروضاً مشابهة', saved: 'استخدم عناصري المحفوظة', pending: 'جارٍ تحميل الاقتراحات…',
    empty: 'لا توجد اقتراحات هنا بعد.', failed: 'تعذّر تحميل هذا القسم.', retry: 'حاول مجدداً',
    browse: 'تصفّح القسم', names: ['المنتجات', 'المأكولات', 'الخدمات', 'الدورات', 'جدها'],
  },
};

export function getDiscoveryLocale(language) {
  const code = language?.toLowerCase().split('-')[0];
  const locale = Object.hasOwn(locales, code) ? code : 'en';
  return { locale, copy: locales[locale] };
}

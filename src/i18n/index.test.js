import i18n, { resources } from './index';
import { describe, expect, it } from 'vitest';

describe('rifKANDO localization startup integrity', () => {
  it('loads every supported language without an initialization failure', () => {
    expect(Object.keys(resources).sort()).toEqual(['ar', 'en', 'fr', 'rif']);

    for (const locale of ['ar', 'en', 'fr']) {
      const translation = resources[locale].translation;
      expect(translation).toBeTruthy();
      expect(translation.common).toBeTruthy();
      expect(translation.nav).toBeTruthy();
      expect(translation.footer).toBeTruthy();
      expect(translation.productForm).toBeTruthy();
      expect(translation.productDetails).toBeTruthy();
      expect(translation.productDetails.review).toBeTruthy();
      expect(i18n.getResourceBundle(locale, 'translation')).toBeTruthy();
    }
  });

  it('keeps the Tarifit preview opt-in and falls back on high-stakes wording', () => {
    expect(i18n.t('nav.mida', { lng: 'rif', fallbackLng: false })).toBe('Suq n Wammar');
    expect(i18n.t('tarifitPreview.greeting', { lng: 'rif' })).toBe('Azul!');
    for (const key of ['auth.signIn', 'codPricing.finalAmount', 'sellerCod.cancelOrder']) {
      expect(i18n.t(key, { lng: 'rif' })).toBe(i18n.t(key, { lng: 'en', fallbackLng: false }));
    }
  });

  it('renders the submitted Tarifact course wording with intact placeholders and plurals', () => {
    const lng = 'rif';
    expect(i18n.t('courseMarketplace.viewMedia', { lng, title: 'A course' })).toBe('Ssik af umawal n A course');
    expect(i18n.t('courseMarketplace.students', { lng, count: 1 })).toBe('1 anelmad');
    expect(i18n.t('courseMarketplace.students', { lng, count: 2 })).toBe('2 inelmadn');
    expect(i18n.t('courseMarketplace.details.minutes', { lng, count: 5 })).toBe('5 tasdidt');
    expect(i18n.t('nav.mida', { lng: 'en' })).toBe('Food Market');
    expect(i18n.t('nav.mida', { lng: 'ar' })).toBe('المأكولات');
  });

  it('preserves Tarifact transfer details, offer counts and FINDit fallback messages', () => {
    const lng = 'rif';
    expect(i18n.t('courseMarketplace.details.transferTo', { lng, amount: 240, holder: 'Account holder', bank: 'Bank name' }))
      .toBe('Awi 240 MAD ɣer Account holder deg Bank name.');
    expect(i18n.t('courseMarketplace.details.purchaseReference', { lng, reference: 'ORDER-123' })).toBe('Seqdec aɣbalu-agi n usɣi: ORDER-123');
    expect(i18n.t('courseMarketplace.details.awaitingVerification', { lng })).toBe('Aṛaǧu asenqed s ufus.');
    expect(i18n.t('findit.public.offer', { lng, count: 1 })).toBe('1 asumer');
    expect(i18n.t('findit.public.offer', { lng, count: 2 })).toBe('2 isumar');
    expect(i18n.t('findit.public.budgetUpTo', { lng, amount: '300 MAD' })).toBe('Ar 300 MAD');
    expect(i18n.t('findit.form.publish', { lng })).toBe('Ssuffeɣ asuter n Afit');
    expect(i18n.t('findit.form.created', { lng })).toBe('Aseqsi-inek n Afit yella d amezday. Iznuzan zemren ad aznen tifrat.');
    expect(i18n.t('findit.buyer.checkoutEyebrow', { lng })).toBe('Confirm Afit solution');
    expect(i18n.t('findit.buyer.confirm', { lng })).toBe(i18n.t('findit.buyer.confirm', { lng: 'en' }));
    expect(i18n.t('findit.buyer.creating', { lng })).toBe('Asnulfu n wemter n COD...');
    expect(i18n.t('findit.buyer.created', { lng })).toBe('Afran n Afit yettwaqbel. Amter n COD-ik iwjed.');
    expect(i18n.t('findit.seller.yourSolution', { lng, status: 'FINDit listing' })).toBe('Lḥil-inek: FINDit listing');
    expect(i18n.t('findit.navigation', { lng })).toBe('Afit');
    expect(i18n.t('findit.navigation', { lng: 'en' })).toBe('FINDit');
  });

  it.each([
    ['en', 'One marketplace built for opportunity everywhere'],
    ['fr', 'Une seule place de marché pour créer des opportunités partout'],
    ['ar', 'سوق واحد يفتح باب الفرص في كل مكان'],
  ])('uses the homepage tagline in %s', (lng, tagline) => {
    expect(i18n.t('home.valueStatement', { lng, fallbackLng: false })).toBe(tagline);
  });

  it('keeps the complete FINDit interface translated and branded per language', () => {
    const requiredFindItAreas = ['public', 'form', 'buyer', 'seller', 'status'];

    for (const area of requiredFindItAreas) {
      expect(resources.fr.translation.findit?.[area]).toBeTruthy();
      expect(resources.ar.translation.findit?.[area]).toBeTruthy();
    }

    expect(resources.ar.translation.nav.findit).toBe('جدها');
    expect(resources.ar.translation.findit.navigation).toBe('جدها');
    expect(resources.fr.translation.nav.findit).toBe('Trouvez-le');
    expect(resources.fr.translation.findit.navigation).toBe('Trouvez-le');
    expect(resources.fr.translation.findit.public.title).not.toBe(resources.en.translation.findit.public.title);
    expect(resources.fr.translation.findit.form.publish).not.toBe(resources.en.translation.findit.form.publish);
  });

  it('does not leave any FINDit interface leaf on the English fallback path', () => {
    const findMissingLeaves = (reference, translated, path = '') => Object.entries(reference).flatMap(([key, value]) => {
      const nextPath = path ? `${path}.${key}` : key;
      if (value && typeof value === 'object') return findMissingLeaves(value, translated?.[key], nextPath);
      return typeof translated?.[key] === 'string' && translated[key].trim() ? [] : [nextPath];
    });

    expect(findMissingLeaves(resources.en.translation.findit, resources.fr.translation.findit)).toEqual([]);
    expect(findMissingLeaves(resources.en.translation.findit, resources.ar.translation.findit)).toEqual([]);
  });

  it('keeps account, seller workspace, and internal operation navigation translated', () => {
    const requiredAreas = ['auth', 'sellerDashboard', 'operations'];

    for (const locale of ['fr', 'ar']) {
      for (const area of requiredAreas) {
        expect(resources[locale].translation[area]).toBeTruthy();
        expect(Object.keys(resources[locale].translation[area]).length).toBeGreaterThan(0);
      }
    }

    expect(resources.fr.translation.auth.signIn).toBe('Se connecter');
    expect(resources.fr.translation.sellerDashboard.orders).toBe('Commandes');
    expect(resources.ar.translation.operations.codDesk).toContain('الدفع عند الاستلام');
  });
});

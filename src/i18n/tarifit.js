export const TARIFIT = 'rif';
export const TARIFACT_LABEL = 'Tarifact';

// Founder-supplied wording through T0249 (T0201–T0219 pending). Untranslated keys
// intentionally use the existing English catalog.
export const tarifit = {
  common: {
    search: 'Nadi ifarisen...', profile: 'Amaɣnu-inu', dashboard: 'Tafelwit n umzuzu', login: 'Kemmel s Google',
    logout: 'Ffeɣ', loading: 'Ar ittali...', backToTop: 'Ɛqeb s ufella ↑', allRightsReserved: 'Akk izerfan ttwaḥerzen.',
    sellerDashboard: 'Tafelwit n umzuzu', myOrders: 'Tiwuriwin-inu', myFinditRequests: 'Iseqsiyen-inu n FINDit',
    savedItems: 'Ifarisen ittwaḥerzen', becomeSeller: 'Uɣur d amzuzu', closeMenu: 'Rrem umuɣ n tunigin',
    openMenu: 'Ldi umuɣ n tunigin', accountMenu: 'Umuɣ n umiḍan', languageSelector: 'Amesfar n tutlayt',
    english: 'Taglizit', french: 'Tafransist', arabic: 'Taɛrabt', reviewsUnavailable: 'Iɛqiden ur zmiren ad ttaliyen.',
  },
  nav: {
    products: 'Afaris', courses: 'Tiɣriwin', services: 'Tiwuriwin', digital: 'Aḍrfi', favorites: 'Imenyafen',
    cart: 'Taqeft', menu: 'Umuɣ', findit: 'FINDit', mida: 'Suq n Wammar',
  },
  footer: {
    kicker: 'SEG LMEƔRIB ɣER UMAḌAL.', description: 'Yiwen n usmel i ifarisen, tiwuriwin tinusbiyin, d tuttriwin n FINDit.',
    marketplace: 'Asuq', sellers: 'Zzenz s rifKANDO', support: 'Tallalt & Azref', startSelling: 'Eqqel d Amzenzi',
    sellerGuidelines: 'Anu n Umzenzi', pricing: 'Tiwuriwin & Atig', helpCenter: 'Asnubg n Tallalt', contactUs: 'Nermes',
    terms: 'Tiwuriwin n Uzday', privacy: 'Tasertit n Tabaḍnit', shop: 'Taḥanut', learn: 'Lmed', hire: 'Aqḍu', book: 'Aɣ',
  },
  home: {
    welcome: 'Ansuf ɣer', description: 'Ifarisen n tɣara, imussnawen yettwaḍfaren, d iseqsiyen n FINDit seg Meṛṛuk ɣer umaḍal.',
    startShopping: 'Bdu Tiɣin', becomeSeller: 'Eqqel d Amzenzi', explore: 'Snirem', categories: 'Taggayin',
    featured: 'Ifarisen yettwafren', viewAll: 'Wali akk', ready: 'Thedjed ad tebduḍ aznzi?', join: 'Bdu aznzi s rifKANDO',
    headline: 'Aɣ. Af. Aqḍu. Ɛfu.', headlineLead: 'Aɣ. Af. Aqḍu.', headlineAccent: 'Ɛfu.',
    tryFindit: 'Tettqellibeḍ ɣef wacemma? Ɛreḍ AFIt', viewListing: 'Ssik af umawal', exploreSection: 'Snirem tigejdit-a',
    valueStatement: 'Yiwen n umerkanti yettwaxedmen i tignatin deg mkul amkan',
  },
  courseMarketplace: {
    title: 'Tiɣriwin', lead: 'Lmed tizuriwin tixatarin sɣur iselmaden yettwamanen.', loading: 'Asali n yiselmaden…',
    loadError: 'Ur nezmir ara ad nessali iselmaden. Ɛreḍ tikkelt-nniḍen.', empty: 'Ulac iselmaden i yellan ɣir tura.',
    viewMedia: 'Ssik af umawal n {{title}}', video: 'Avidyu', mediaCount: '{{count}} n iferdisen', by: 'Sɣur',
    unknownInstructor: 'Aselmad', students_one: '{{count}} anelmad', students_other: '{{count}} inelmadn',
    explore: 'Ssikel tayyara', itemLabel: 'tiyyarin',
    details: {
      loadError: 'Yeffeɣ ɣef usali n tayyara', loginRequired: 'Ttxil-k sekcem ɣef usekkem',
      enrollError: 'Yeffeɣ ɣef usenti n usekkem', transferSubmitted: 'Tanfult n uselkem inek tettwaceggaɛ i usenqed n ufus.',
      transferError: 'Ur izmir ara ad iceggɛ tanfult n uselkem', loading: 'Asali n tmurt…', notFound: 'Tmurt ur tettwaf',
      back: 'Ɛqeb', reviews: '{{count}} ismaden', students: '{{count}} inelmadn', hours: '{{count}} isragen',
      instructor: 'Aselmad n tmurt', whatYouLearn: 'D acu ara tlemded', curriculum: 'Aɣerbaz n tmurt', minutes: '{{count}} tasdidt',
      noDescription: 'Ulac aseqsi i yellan', joinZoom: 'Ddu ɣer tɣimit tusligt n Zoom', openTelegram: 'Ldi tiɣbula tusligin n Telegram',
      accessLocked: 'Isallen n unekcum ttwaɛawnen mbaɛd asenqed n ufru', preview: 'Ta d tamsirt n tmuɣli tilellit',
      comingSoon: 'Agbur n uselmed yedda d ɣer zdat…', enrolled: 'Teskecmed!',
      enrolledHint: 'Xtar tamsirt seg uɣawas n uselmed bac ad tkemmled tɣuri.',
      viewInstructions: 'Wali tinaḍin n usiweḍ s lbanka', transferInstructions: 'Tinaḍin n usiweḍ s lbanka',
      transferTo: 'Awi {{amount}} MAD ɣer {{holder}} deg {{bank}}.', purchaseReference: 'Seqdec aɣbalu-agi n usɣi: {{reference}}',
      manualVerification: 'rifKANDO itḥeqqeq s ufus ma d-yekka uɣbalu send ad yefk tazmert. Tizdayin n YouTube ur yettwaskaren zemren ad ttwaḍfent.',
      transferReference: 'Aɣbalu-inek n usɣi n lbanka', submitVerification: 'Azen i usenqed',
      awaitingVerification: 'Aṛaǧu asenqed s ufus.', learnFromInstructor: 'Lmed ɣur umessegzay', lessons: '{{count}} timsirin',
    },
  },
  findit: {
    navigation: 'FINDit',
    public: {
      eyebrow: 'FINDit', title: 'Tesriḍ kra n wayen iɣef?',
      lead: 'Glem ayen i tettnadiḍ yiwet n tikkelt. Imzuzan ad aznen tifratin i imṣadan s wudem uslig, kečč tferneḍ tin i k-yelhan.',
      postRequest: 'Ssuffeɣ tuttra', signInToPost: 'Kcem akken ad tessuffeɣ', viewBuyerRequests: 'Wali ttiwura n yimesɣan',
      processTitle: 'Yettwaxdem i ttiwura n tidett',
      processText: 'FINDit yebḍa ɣef udlis n ifarisen. D iɣeblan i yimesɣan ur zmiren ad ttafgen fessus.',
      processOne: 'Imzuzan ssuffɣen tifraten tusridin', processTwo: 'Tesqabaled tiferniyin s wudem uslig',
      processThree: 'Xelleṣ kan s idrimen deg ubrid n ussuɣ', openRequests: 'Ldi ttiwura n yimesɣan',
      requestsHeading: 'Ttiwura i zemren imzuzan ad frun tura',
      requestsDescription: 'Yal tuttra tettwabḍa ɣef Ifarisen, tettban-d kan tilɣa i ilaqen akken ad tessuffeɣ tifrat.',
      discoverLabel: 'Af-d imsɣi n ttwuriwin', searchPlaceholder: 'Nadi tuttriwin n umsag...', allCategories: 'Marra taggayin',
      cityPlaceholder: 'Ssisem s temdint n usiweḍ', sort: 'Ssems tuttriwin', sortNewest: 'Tamaynut tazwara',
      sortOffers: 'Aṭṭas n yimezrawen n umziz', sortBudgetAsc: 'Amezwaru n uɣrud ameẓẓyan', sortBudgetDesc: 'Amezwaru n uɣrud ameqqran',
      emptyFiltered: 'Ulac tuttri teldin yemṣadan ɣ widak imsissen. Sfeḍ-iten neɣ ari-d tuttri i tesriḍ.',
      dashboard: 'Tafelwit-inu n FINDit', loading: 'Ari tuzzya n FINDit...', emptyTitle: 'Ulac tuttriwin ittweḥlin ɣer zzat',
      emptyText: 'Iggʷa amezwaru ad tessufɣeḍ ayen tesriḍ. Imzuzar ad d-rarn tifras ɣer FINDit dashboard-nnek.',
      createRequest: 'Snulfu tuttri', expires: 'Ad ifakk {{date}}', offer_one: '{{count}} asumer', offer_other: '{{count}} isumar',
      anyCondition: 'Krayen ḥal', preferredCondition: '{{condition}} ittwaḥemmel', sendSolution: 'Azen tifras',
      budgetOpen: 'Budget yeldin', budgetUpTo: 'Ar {{amount}}', loadMore: 'Ssali-d ugar n tuttriwin',
      loadingMore: 'Asali n tuttriwin n FINDit...', loadMoreError: 'Ur nessaweḍ ad nessali tuttriwin n FINDit. Ɛreḍ tikkelt-nniḍen.',
      openUntilClosed: 'Iṛẓem alamma t-tɣleq umesɣi.',
    },
    form: {
      eyebrow: 'Tuttra n FINDit', title: 'Ini i imezzagn d acu tebɣiḍ s ṣṣeḥ.',
      description: 'Tiwlafin d aɣbalu, maca ttɛawnen imezzagn ad ẓṛen taɣawsa yelhan.', titleLabel: 'Acu la tettnadiḍ?',
      titlePlaceholder: 'Amedya: Tafat n zzayt n 2016 Dacia Logan', detailsLabel: 'Isallen i ttɛawnen imezzagn ad ẓṛen-t',
      detailsPlaceholder: 'Tanddint, tamudemt, uṭṭun n umawal, tiddi, ini, neɣ isallen n umṣawaḍ.',
      category: 'Taggayt', city: 'Tandint n usiweḍ', cityPlaceholder: 'Amedya: Ṭanja', condition: 'Addad',
      budget: 'Adrim ameqqran n uɣrud s MAD', duration: 'Eǧǧ asuter yeldi i', photos: 'Tiwlafin n umawal',
      photosHelp: 'Ar 3 tiwlafin JPEG, PNG, neɣ WebP. Ur d-ssuffeɣ ara isemliyen n timagit.', addPhotos: 'Rnu tiwlafin',
      uploading: 'Asali...', footer: 'Asuter-inek yettɣimi yeldi alamma t-tmeddu. Iswi n umzzenzi yettɣimi deg rifKANDO, tettxellṣeḍ s idrimen deg usiweḍ',
      publish: 'Ssuffeɣ asuter n FINDit', publishing: 'Asexdem...',
      validBudget: 'Sekcem budjet amezwaru yelhan. Seqdec 0 ma tebɣit tirmitin war tilas n budjet.',
      validDuration: 'Xtar melmi ara yeqqim asuter-inek yeldin.', conditions: { any: 'Krayen ḥal', new: 'Amaynut waha', used: 'Amensay iggʷa' },
      created: 'Aseqsi-inek n FINDit yella d amezday. Iznuzan zemren ad aznen tifrat.',
      uploadError: 'Ur izmir ad yessali tawlaft-a n tmenna.',
      categories: { auto: 'Ttumubin d Ifecka', electronics: 'Tilifunat d Ilektroniyin', home: 'Axxam d Imeεracen', tools: 'Ifecka d Iweεεaren', fashion: 'Tisufa d Isekkiren', other: 'Wiyaḍ' },
      days: '{{count}} wussan', photoLimit: 'Tzemmreḏ aḏ terniḏ ar 3 n tfuṭuwin n usniɛet.',
      photoRequirements: 'Sxeddem tifuṭuwin n JPEG, PNG niɣ WebP ar 5 MB kul icten.', removePhoto: 'Kkes tafuṭut n usniɛet',
    },
    buyer: {
      eyebrow: 'Tafelwit-inu n FINDit', condition: 'Addad', title: 'Seqsa ict n twalat. Smqudda tifrat nican.',
      lead: 'Isuturen nnec mefruzen x ukatalug n uselɛet. Tifrat n inzzaḏen, atig, d uxelles s COD qqiment ḏa.',
      active_one: '{{count}} n usutur yuran', active_other: '{{count}} n isuturen yuran', requests: 'Isuturen nnec',
      solutionsHeading: 'Tifrat n inzzaḏen ttasent-id ḏa', privateOffers: 'Ḏ cek waha i izemmren aḏ iẓer tiwwafkin i yemmugen i usutur nnec.',
      loading: 'Ad tesseɣliḍ amezwaru n umahil-ik n FINDit...', emptyTitle: 'Ulac tuttriwin ɣer da',
      emptyText: 'Ssuffeɣ tuttri-ik tamezwarut ɣer ufella. Imzuzan ad aznen tifrat tisemḍant, tettwamqablen ɣer da.',
      cancel: 'Semmet tuttri', cancelConfirm: 'Semmet tuttri-a n FINDit? Tifratin n imzuzan urmidin ad ttwaqqnen.',
      cancelled: 'Tutri n FINDit tettwasemmet.', openBudget: 'Ldi adrim', budgetUpTo: 'Adrim alamma d {{amount}}',
      solution_one: '{{count}} tifrat n umzuz', solution_other: '{{count}} tifratin n imzuzan',
      creating: 'Asnulfu n wemter n COD...', created: 'Afran n Afit yettwaqbel. Amter n COD-ik iwjed.',
    },
    seller: {
      anyCondition: 'Krayen ḥal', send: 'Azen tifras', budgetOpen: 'Budget yeldin', budgetUpTo: 'Ar {{amount}}',
      eyebrow: 'FINDit amkan n umssebḍi', title: 'Radd ɣef tiwjiwin n umesɣi s tifrat tusridt.',
      lead: 'Ssuffeɣ aɣawas amezwaru d lweqt n twasli. COD Operations tqar lwasl ɣer zdat n umesɣi mi ad ittqabal lqima. FINDit tesseqdac 5% rifKANDO n lkumisiyun ɣer zdat n uselkem n COD.',
      independent: 'Azzayri ɣef Products', independentText: 'Tifrat n FINDit inek ttwaliɣ kan ɣer umesɣi i isseqsa. Ur tettwabḍa ɣer lkatalug n uɣawas.',
      requests: 'Ameḥḍar yesteqsa', heading: 'Lḥul yettwaḥḥaɣ ɣef wayen tzemreḍ ad tḥellu', open: '{{count}} yettwaḥḥaɣ',
      loading: 'Asali n yesteqsiyen n yimeḥḍar...', emptyTitle: 'Ulac isteqsiyen n FINDit yettwaḥḥaɣen',
      emptyText: 'Isteqsiyen imaynutn ad d-ibanen dagi mi ara yeḥwaj umḥḍar taɣawsa tusridt.',
      requestedCondition: '{{condition}} yettwasuter', yourSolution: 'Lḥil-inek: {{status}}', solutions: 'Lḥul-inek', status: 'Addad n uɛraḍ',
      noSolutions: 'Mi tjerred ɣef tuttra n umesɣi, addad-is itban da.', reply: 'Rri ɣef tuttra n FINDit',
      formNote: 'Efk i umesɣi tifrat tusridt, d tidet. Amessay d ufru yezgan ɣer rifKANDO.',
      solutionTitle: 'Azwel n tifrat', solutionDescription: 'Mayɣar aya d amsada amezwaru', price: 'Ata n tɣawsa s MAD',
      deliveryFee: 'Tawuri n ussawaḍ s MAD', deliveryIncluded: '0 ma yella deg-s',
      deliveryQuoteNote: 'Assawaḍ ittwasqen sɣur rifKANDO COD Operations segmi amesɣi iqbel tifrat.', estimate: 'Aqdar n ussawaḍ',
      commission: 'rifKANDO ittawi 5% n wazal n tɣawsa kan mbaɛ ma tettwawṣel d tettwaxellṣ tneḍḍa n FINDit COD.',
      sending: 'Ar tettwaznen tifrat...', sent: 'Azen tifrat n Afit',
    },
  },
  buyer: { orders: { title: 'Tiwuriwin-inu' }, items_other: '{{count}} n iferdisen', back: 'Ɛqeb' },
  sellerDashboard: {
    title: 'Tafelwit n umzuzu', savedItems: 'Ifarisen ittwaḥerzen', products: 'Afaris', courses: 'Tiɣriwin',
    services: 'Tiwuriwin', digital: 'Aḍrfi', cart: 'Taqeft', findit: 'FINDit', courseInstructor: 'Aselmad n tmurt',
  },
  sellerOverview: { products: 'Afaris' },
  sellerProducts: { columns: { condition: 'Addad' } },
  products: { title: 'Afaris', searchPlaceholder: 'Nadi ifarisen...', viewMedia: 'Ssik af umawal n {{title}}', video: 'Avidyu', itemCount: '{{count}} n iferdisen', reviewCount: '{{count}} ismaden', allCategories: 'Marra taggayin', sortNewest: 'Tamaynut tazwara', category: 'Taggayt', condition: 'Addad' },
  productForm: { category: 'Taggayt', condition: 'Addad' },
  productDetails: { products: 'Afaris', video: 'Avidyu', back: 'Ɛqeb', reviews: '{{count}} ismaden', shipping: { category: 'Taggayt', condition: 'Addad' } },
  courseLessons: { curriculum: 'Aɣerbaz n tmurt', minutes: '{{count}} tasdidt', lessonCount_other: '{{count}} timsirin' },
  launch: { sections: { courses: 'Tiɣriwin', services: 'Tiwuriwin' } },
  catalogDiscovery: { products: 'Afaris', food: 'Suq n Wammar' },
  codFinance: { other: 'Wiyaḍ' },
  tarifitPreview: { greeting: 'Azul!' },
};

export const afitName = (text) => text.replace(/\b(?:findit|afit)\b/gi, 'Afit');

// Brand application copy only, not interpolation values, user content, or URLs.
// Copy an English fallback only when its visible brand name needs localization.
export function buildTarifactCatalog(english, translated = tarifit) {
  return Object.fromEntries([...new Set([...Object.keys(english), ...Object.keys(translated)])].flatMap(key => {
    const base = english[key];
    const own = translated[key];
    if (typeof own === 'string') return [[key, afitName(own)]];
    if (typeof base === 'string' && afitName(base) !== base && !/^https?:|^\//.test(base)) return [[key, afitName(base)]];
    if ((base && typeof base === 'object' && !Array.isArray(base)) || (own && typeof own === 'object' && !Array.isArray(own))) {
      const group = buildTarifactCatalog(base || {}, own || {});
      if (Object.keys(group).length) return [[key, group]];
    }
    return [];
  }));
}

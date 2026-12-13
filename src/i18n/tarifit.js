export const TARIFIT = 'rif';
export const TARIFACT_LABEL = 'Tarifact';

// Founder-supplied wording, workbook batch T0001–T0089. Untranslated keys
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
    },
  },
  findit: { navigation: 'FINDit', public: { eyebrow: 'FINDit' } },
  buyer: { orders: { title: 'Tiwuriwin-inu' }, items_other: '{{count}} n iferdisen', back: 'Ɛqeb' },
  sellerDashboard: {
    title: 'Tafelwit n umzuzu', savedItems: 'Ifarisen ittwaḥerzen', products: 'Afaris', courses: 'Tiɣriwin',
    services: 'Tiwuriwin', digital: 'Aḍrfi', cart: 'Taqeft', findit: 'FINDit', courseInstructor: 'Aselmad n tmurt',
  },
  sellerOverview: { products: 'Afaris' },
  products: { title: 'Afaris', searchPlaceholder: 'Nadi ifarisen...', viewMedia: 'Ssik af umawal n {{title}}', video: 'Avidyu', itemCount: '{{count}} n iferdisen', reviewCount: '{{count}} ismaden' },
  productDetails: { products: 'Afaris', video: 'Avidyu', back: 'Ɛqeb', reviews: '{{count}} ismaden' },
  courseLessons: { curriculum: 'Aɣerbaz n tmurt', minutes: '{{count}} tasdidt' },
  launch: { sections: { courses: 'Tiɣriwin', services: 'Tiwuriwin' } },
  catalogDiscovery: { products: 'Afaris', food: 'Suq n Wammar' },
  tarifitPreview: { greeting: 'Azul!' },
};

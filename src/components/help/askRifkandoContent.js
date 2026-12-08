export const MAX_QUESTION_LENGTH = 160
export const QUICK_TOPICS = ['tracking', 'delivery', 'findit', 'selling']

export const assistantCopy = {
  en: {
    title: 'Ask rifKANDO', description: 'Get a quick answer from the rifKANDO Help Center.',
    label: 'Your question', placeholder: 'Example: How does cash on delivery work?', submit: 'Find an answer',
    topics: 'Popular questions', privacy: 'Your question stays on this page. Don’t enter personal or payment information.',
    unknown: 'I couldn’t find a reliable answer. Try a topic below or contact the rifKANDO team.',
    contact: 'Contact the team',
  },
  fr: {
    title: 'Interrogez rifKANDO', description: 'Trouvez rapidement une réponse du Centre d’aide rifKANDO.',
    label: 'Votre question', placeholder: 'Exemple : comment payer à la livraison ?', submit: 'Trouver une réponse',
    topics: 'Questions fréquentes', privacy: 'Votre question reste sur cette page. N’y saisissez aucune donnée personnelle ou de paiement.',
    unknown: 'Je n’ai pas trouvé de réponse fiable. Choisissez un sujet ci-dessous ou contactez l’équipe rifKANDO.',
    contact: 'Contacter l’équipe',
  },
  ar: {
    title: 'اسأل rifKANDO', description: 'اعثر بسرعة على إجابة من مركز مساعدة rifKANDO.',
    label: 'سؤالك', placeholder: 'مثال: كيف يعمل الدفع عند الاستلام؟', submit: 'ابحث عن إجابة',
    topics: 'أسئلة شائعة', privacy: 'يبقى سؤالك في هذه الصفحة. لا تُدخل معلومات شخصية أو بيانات الدفع.',
    unknown: 'لم أجد إجابة موثوقة. اختر موضوعًا أدناه أو تواصل مع فريق rifKANDO.',
    contact: 'تواصل مع الفريق',
  },
}

// Each answer links only to a known rifKANDO route. Never infer transaction
// status, eligibility, exact fees or other account-specific information.
export const helpAnswers = {
  tracking: {
    href: '/orders',
    en: ['Track an order', 'Sign in and open My Orders, then select the order to see the latest available delivery updates. This assistant can’t look up your order.', 'Open My Orders'],
    fr: ['Suivre une commande', 'Connectez-vous et ouvrez Mes commandes, puis sélectionnez la commande pour voir les dernières informations de livraison disponibles. Cet assistant n’a pas accès à votre commande.', 'Ouvrir Mes commandes'],
    ar: ['تتبّع طلب', 'سجّل الدخول وافتح طلباتي، ثم اختر الطلب للاطّلاع على آخر تحديثات التوصيل المتاحة. لا يمكن لهذا المساعد الاطّلاع على طلبك.', 'افتح طلباتي'],
    phrases: ['track', 'tracking', 'where is my order', 'delivery status', 'order status', 'suivi de commande', 'suivre ma commande', 'suivre une commande', 'où est ma commande', 'statut de ma commande', 'تتبع', 'اتتبع', 'حالة الطلب', 'أين طلبي', 'فين الطلب', 'فين وصل الطلب', 'فين وصل طلبي'],
  },
  delivery: {
    href: '/products',
    en: ['Cash on delivery', 'For cash-on-delivery orders, pay when you receive the parcel. Check your order for the confirmed delivery fee and amount due before handing over money.', 'Browse products'],
    fr: ['Paiement à la livraison', 'Pour une commande en paiement à la livraison, payez à la réception du colis. Consultez votre commande pour vérifier les frais de livraison confirmés et le montant à régler.', 'Voir les produits'],
    ar: ['الدفع عند الاستلام', 'إذا اخترت الدفع عند الاستلام، ادفع عند تسلّم الطرد. راجع طلبك لمعرفة رسوم التوصيل المؤكدة والمبلغ المستحق قبل الدفع.', 'تصفّح المنتجات'],
    phrases: ['cod', 'cash on delivery', 'pay on delivery', 'delivery fee', 'delivery cost', 'paiement à la livraison', 'payer à la livraison', 'frais de livraison', 'الدفع عند الاستلام', 'الدفع عند التسليم', 'رسوم التوصيل', 'ثمن التوصيل', 'نخلص حتى يوصل'],
  },
  findit: {
    href: '/findit',
    en: ['Find something specific', 'Can’t find an item in Products? Post a FINDiT request describing what you need. Sellers can respond with offers you can review in your FINDiT dashboard.', 'Open FINDiT'],
    fr: ['Trouver un article précis', 'Vous ne trouvez pas un article dans le catalogue ? Publiez une demande dans Trouvez-le en décrivant ce que vous cherchez. Vous pourrez consulter les offres des vendeurs dans votre espace Trouvez-le.', 'Ouvrir Trouvez-le'],
    ar: ['ابحث عن منتج محدّد', 'لم تجد المنتج في قسم المنتجات؟ انشر طلبًا في «جدها» وصف فيه ما تبحث عنه. يمكنك مراجعة عروض البائعين في لوحة «جدها».', 'افتح «جدها»'],
    phrases: ['findit', 'find it', 'request a product', 'hard to find', 'trouvez le', 'demande de produit', 'article introuvable', 'جدها', 'اعثر عليها', 'ابحث عن منتج', 'أبحث عن منتج', 'كنقلب على منتج'],
  },
  selling: {
    href: '/choose-seller-type',
    en: ['Become a seller', 'Sign in, choose Become a Seller, and select the workspace that fits what you offer. Use the Seller Guide to prepare your first listing.', 'Choose a seller workspace'],
    fr: ['Devenir vendeur', 'Connectez-vous, choisissez Devenir vendeur, puis sélectionnez l’espace adapté à votre activité. Consultez le Guide du vendeur pour préparer votre première annonce.', 'Choisir un espace vendeur'],
    ar: ['ابدأ البيع', 'سجّل الدخول واختر «كن بائعًا»، ثم حدّد مساحة العمل المناسبة لنشاطك. راجع دليل البائع لإعداد إعلانك الأول.', 'اختر مساحة البائع'],
    phrases: ['seller', 'become a seller', 'start selling', 'publish a listing', 'sell my product', 'vendeur', 'devenir vendeur', 'commencer à vendre', 'publier une annonce', 'بائع', 'أصبح بائعا', 'كيف أبيع', 'نبيع', 'انشر اعلان', 'نشر إعلان'],
  },
  fees: {
    href: '/pricing',
    en: ['Seller fees and pricing', 'Check Fees & Pricing for the rules that apply to the section you sell in. For a specific commission or payout, contact the team so they can review it securely.', 'See Fees & Pricing'],
    fr: ['Frais et tarifs vendeurs', 'Consultez la page Frais et tarifs pour connaître les règles applicables à votre rubrique. Pour une commission ou un versement précis, contactez l’équipe pour un examen sécurisé.', 'Voir les frais et tarifs'],
    ar: ['رسوم البائع والتسعير', 'راجع صفحة الرسوم والأسعار لمعرفة القواعد الخاصة بالقسم الذي تبيع فيه. إذا كان سؤالك عن عمولة أو مستحقات معيّنة، فتواصل مع الفريق لمراجعتها بأمان.', 'اطّلع على الرسوم والأسعار'],
    phrases: ['commission', 'pricing', 'seller fees', 'selling fees', 'frais vendeur', 'tarifs', 'frais de vente', 'العمولة', 'عمولة', 'رسوم البائع', 'الرسوم والأسعار'],
  },
  account: {
    href: '/login',
    en: ['Sign in or create an account', 'Use Continue with Google on the sign-in page. If you can’t access your Google account or something looks wrong, contact the team without sharing codes or passwords.', 'Open sign-in'],
    fr: ['Se connecter ou créer un compte', 'Utilisez Continuer avec Google sur la page de connexion. Si vous ne pouvez pas accéder à votre compte Google ou constatez un problème, contactez l’équipe sans partager de code ni de mot de passe.', 'Ouvrir la page de connexion'],
    ar: ['سجّل الدخول أو أنشئ حسابًا', 'اختر «المتابعة باستخدام Google» في صفحة تسجيل الدخول. إذا تعذّر الوصول إلى حساب Google أو واجهت مشكلة، تواصل مع الفريق دون مشاركة أي رمز أو كلمة مرور.', 'افتح صفحة تسجيل الدخول'],
    phrases: ['sign in', 'login', 'log in', 'register', 'create an account', 'google', 'connexion', 'se connecter', 'inscription', 'créer un compte', 'تسجيل الدخول', 'انشاء حساب', 'نسجل', 'حساب غوغل'],
  },
  checkout: {
    href: '/products',
    en: ['Place a product order', 'Open an available product, add it to your cart, and review the checkout details before confirming. Your order will appear in My Orders.', 'Browse products'],
    fr: ['Commander un produit', 'Ouvrez la fiche d’un produit disponible, ajoutez-le au panier et vérifiez les détails avant de confirmer. Votre commande apparaîtra dans Mes commandes.', 'Voir les produits'],
    ar: ['اطلب منتجًا', 'افتح صفحة منتج متاح وأضفه إلى سلتك، ثم راجع تفاصيل الطلب قبل تأكيده. سيظهر الطلب في «طلباتي».', 'تصفّح المنتجات'],
    phrases: ['place an order', 'buy a product', 'add to cart', 'checkout', 'passer une commande', 'acheter un produit', 'ajouter au panier', 'إتمام الشراء', 'أطلب منتجا', 'اضافة الى السلة', 'كيف نطلب'],
  },
  courses: {
    href: '/courses',
    en: ['Explore courses', 'Open a course to see its instructor, format, and enrollment details. For help with a course you already enrolled in, contact support.', 'Browse courses'],
    fr: ['Explorer les cours', 'Ouvrez la fiche d’un cours pour voir son formateur, son format et les modalités d’inscription. Pour un cours auquel vous êtes déjà inscrit, contactez l’assistance.', 'Voir les cours'],
    ar: ['استكشف الدورات', 'افتح صفحة الدورة للاطّلاع على المدرّب وطريقة التعلّم وتفاصيل التسجيل. إذا كنت مسجّلًا بالفعل وتحتاج إلى مساعدة، فتواصل مع الدعم.', 'تصفّح الدورات'],
    phrases: ['course', 'courses', 'enroll', 'lesson', 'cours', 'leçon', 'formation', 'دورة', 'دورات', 'درس', 'الدورات'],
  },
  services: {
    href: '/services',
    en: ['Find a service', 'Browse Services to compare listings and provider profiles. Review the service details and use the options on its page to contact the provider or send a request.', 'Browse services'],
    fr: ['Trouver un service', 'Parcourez les Services pour comparer les annonces et les profils. Consultez les détails, puis utilisez les options de la page pour contacter le prestataire ou envoyer une demande.', 'Voir les services'],
    ar: ['اعثر على خدمة', 'تصفّح قسم الخدمات لمقارنة العروض وملفات مقدّمي الخدمات. راجع التفاصيل، ثم استخدم الخيارات المتاحة في الصفحة للتواصل أو إرسال طلب.', 'تصفّح الخدمات'],
    phrases: ['hire a professional', 'find a service', 'request a service', 'services', 'prestataire', 'trouver un service', 'أطلب خدمة', 'مقدم خدمة', 'الخدمات'],
  },
  food: {
    href: '/food-market',
    en: ['Browse Food Market', 'Food Market brings together local food products and listings from restaurants and food makers. Check the listing for its details and the options available to you.', 'Open Food Market'],
    fr: ['Découvrir le Marché alimentaire', 'Le Marché alimentaire rassemble des produits locaux et des offres de restaurants et de producteurs. Consultez chaque annonce pour connaître les détails et les options proposées.', 'Ouvrir le Marché alimentaire'],
    ar: ['تصفّح سوق المأكولات', 'يجمع سوق المأكولات بين المنتجات المحلية وعروض المطاعم ومنتجي الأغذية. راجع الإعلان لمعرفة التفاصيل والخيارات المتاحة لك.', 'افتح سوق المأكولات'],
    phrases: ['food market', 'local food', 'restaurant', 'marché alimentaire', 'produits alimentaires', 'سوق المأكولات', 'المأكولات', 'مطعم', 'مطاعم'],
  },
  support: {
    href: '/contact',
    en: ['Get help from the team', 'For a return, refund, payout, suspicious activity or a specific order issue, use Contact Support. Never share passwords, verification codes, or bank details in this assistant.', 'Open Contact Support'],
    fr: ['Obtenir l’aide de l’équipe', 'Pour un retour, un remboursement, un versement, une activité suspecte ou un problème de commande, contactez l’assistance. Ne partagez jamais de mot de passe, de code de vérification ni de coordonnées bancaires ici.', 'Ouvrir la page d’assistance'],
    ar: ['اطلب مساعدة الفريق', 'للمساعدة في إرجاع منتج أو استرداد مبلغ أو مستحقات أو نشاط مشبوه أو مشكلة في طلب، استخدم صفحة التواصل مع الدعم. لا تشارك كلمات المرور أو رموز التحقق أو البيانات البنكية هنا.', 'افتح صفحة التواصل'],
    phrases: ['refund', 'return an item', 'cancel my order', 'dispute', 'scam', 'payout', 'contact support', 'privacy', 'remboursement', 'annuler ma commande', 'signaler', 'assistance', 'litige', 'confidentialité', 'versement', 'استرداد', 'استرجاع', 'إلغاء الطلب', 'تبليغ', 'الدعم', 'خصوصية', 'مستحقات', 'فلوسي'],
  },
}

const normalize = (value) => value.normalize('NFKD').toLowerCase()
  .replace(/[\p{M}ـ]/gu, '').replace(/ى/g, 'ي').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

const phraseIndex = Object.entries(helpAnswers).map(([topic, answer]) => [
  topic, [...new Set(answer.phrases.map(normalize))],
])

export function matchHelpQuestion(value) {
  if (typeof value !== 'string') return null
  const input = normalize(value.slice(0, MAX_QUESTION_LENGTH))
  if (!input) return null
  const padded = ` ${input} `
  // For competing matches, prefer the more specific phrase. On a tie show
  // the help options rather than guessing which question the visitor meant.
  const matches = phraseIndex.map(([topic, phrases]) => [
    topic,
    Math.max(0, ...phrases
      .filter(phrase => padded.includes(` ${phrase} `))
      .map(phrase => phrase.split(' ').length)),
  ]).filter(([, score]) => score > 0).sort((a, b) => b[1] - a[1])

  return matches.length && matches[0][1] !== matches[1]?.[1] ? matches[0][0] : null
}

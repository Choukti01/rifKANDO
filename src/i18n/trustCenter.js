import { getTrustCenterLanguage } from './trustCenterLabels';

const copy = {
  en: {
    intro: 'Know what rifKANDO checks, what a badge means, and what to do when something looks wrong.',
    reputation: 'A track record is not an identity check',
    explanation: 'Product seller reputation is based on recorded COD deliveries and reviews tied to delivered orders. A reliable-seller badge reflects that history. It does not mean rifKANDO checked the seller’s identity, documents, or credentials.',
    sections: 'What to check before you buy',
    rows: [
      ['Products', 'Compare the listing with the seller’s delivery history and delivered-order reviews. Use the report option on a product listing if it looks misleading.'],
      ['Food Market', 'Ask about ingredients, allergens, freshness, and delivery before ordering. A listing is not a food safety certification.'],
      ['FINDit', 'Compare offers in your FINDit dashboard. Check the item and delivery details before accepting an offer. Do not send an advance transfer for a cash-on-delivery order.'],
      ['Services', 'Check the scope, work samples, and completed-client reviews. Portfolio files and certificates added by providers are not endorsements by rifKANDO. Follow the payment instructions in your service request.'],
      ['Courses', 'Check the curriculum, instructor profile, and any available preview. When paying by bank transfer, use the reference shown in rifKANDO. Access is granted after payment verification, not simply after you submit a reference.'],
    ],
    help: 'Something doesn’t look right?',
    helpText: 'Contact support with the listing link or order reference. Never send a password, sign-in code, or card details.',
    support: 'Contact support',
    seller: 'Read the seller guide',
  },
  fr: {
    intro: 'Découvrez ce que rifKANDO vérifie, ce que signifient les badges et comment réagir en cas de doute.',
    reputation: 'Un historique de ventes ne vaut pas vérification d’identité',
    explanation: 'La réputation des vendeurs de produits repose sur les livraisons avec paiement à la livraison enregistrées et les avis liés à des commandes livrées. Le badge de vendeur fiable reflète cet historique. Il ne signifie pas que rifKANDO a vérifié l’identité, les documents ou les qualifications du vendeur.',
    sections: 'Les points à vérifier avant d’acheter',
    rows: [
      ['Produits', 'Comparez l’annonce avec l’historique de livraison du vendeur et les avis sur les commandes livrées. Si l’annonce semble trompeuse, utilisez l’option de signalement sur sa page.'],
      ['Marché alimentaire', 'Renseignez-vous sur les ingrédients, les allergènes, la fraîcheur et la livraison avant de commander. Une annonce ne constitue pas une certification sanitaire.'],
      ['Trouver un produit', 'Comparez les offres dans votre tableau de bord. Vérifiez le produit et les modalités de livraison avant d’accepter une offre. Ne faites pas de virement anticipé pour une commande payable à la livraison.'],
      ['Services', 'Vérifiez le périmètre de la prestation, les réalisations et les avis de clients dont la prestation est terminée. Les pièces et certificats publiés par un prestataire ne valent pas validation par rifKANDO. Suivez les instructions de paiement de votre demande.'],
      ['Cours', 'Consultez le programme, le profil du formateur et les extraits disponibles. Si vous payez par virement, utilisez la référence affichée sur rifKANDO. L’accès est accordé après vérification du paiement, pas au simple dépôt de la référence.'],
    ],
    help: 'Un doute ou un problème ?',
    helpText: 'Contactez l’assistance avec le lien de l’annonce ou la référence de commande. Ne communiquez jamais votre mot de passe, un code de connexion ou les données de votre carte.',
    support: 'Contacter l’assistance',
    seller: 'Consulter le guide du vendeur',
  },
  ar: {
    intro: 'تعرّف على ما يتحقق منه ريفكاندو، وما تعنيه الشارات، وكيف تتصرف عند الاشتباه في مشكلة.',
    reputation: 'سجل المبيعات لا يعني التحقق من الهوية',
    explanation: 'تستند سمعة بائعي المنتجات إلى عمليات التسليم المسجلة للطلبات المدفوعة عند الاستلام، وإلى تقييمات مرتبطة بطلبات تم تسليمها. وتعكس شارة البائع الموثوق هذا السجل، ولا تعني أن ريفكاندو تحقّق من هوية البائع أو وثائقه أو مؤهلاته.',
    sections: 'ما ينبغي التحقق منه قبل الشراء',
    rows: [
      ['المنتجات', 'قارن تفاصيل الإعلان بسجل التسليم وتقييمات الطلبات التي تم تسليمها. إذا بدا إعلان المنتج مضللاً، استخدم خيار الإبلاغ في صفحته.'],
      ['المأكولات', 'اسأل عن المكونات ومسببات الحساسية وطزاجة الطعام والتوصيل قبل الطلب. عرض المنتج لا يُعد شهادة سلامة غذائية.'],
      ['جدها', 'قارن العروض في لوحة طلباتك. تأكّد من تفاصيل المنتج والتوصيل قبل قبول العرض. لا ترسل حوالة مسبقة لطلب يُدفع ثمنه عند الاستلام.'],
      ['الخدمات', 'راجع نطاق العمل ونماذج الأعمال وتقييمات العملاء بعد اكتمال الخدمة. الملفات والشهادات التي يضيفها مقدّمو الخدمات لا تعني أن ريفكاندو اعتمدها. اتبع تعليمات الدفع الواردة في طلب الخدمة.'],
      ['الدورات', 'اطّلع على محتوى الدورة وملف المدرّب وأي درس تجريبي متاح. عند الدفع بتحويل بنكي، استخدم المرجع الظاهر في ريفكاندو. يُتاح المحتوى بعد التحقق من الدفع، وليس بمجرد إرسال المرجع.'],
    ],
    help: 'هل لاحظت شيئاً مريباً؟',
    helpText: 'تواصل مع الدعم وأرسل رابط الإعلان أو مرجع الطلب. لا ترسل كلمة مرورك أو رمز تسجيل الدخول أو بيانات بطاقتك.',
    support: 'تواصل مع الدعم',
    seller: 'اطّلع على دليل البائع',
  },
};

export const getTrustCenterCopy = (language) => copy[getTrustCenterLanguage(language)];

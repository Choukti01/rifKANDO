import React from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRightIcon, DocumentTextIcon, ScaleIcon, ShieldCheckIcon } from '@heroicons/react/24/outline'
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '../config/supportContact'

const TermsPage = () => {
  const { i18n } = useTranslation()
  const frenchCopy = {
    'Acceptance of terms': 'Acceptation des conditions',
    'Description of service': 'Description du service',
    'User accounts': 'Comptes utilisateurs',
    'Buying and selling': 'Acheter et vendre',
    'Payments and fees': 'Paiements et frais',
    'Cancellations and refunds': 'Annulations et remboursements',
    'Prohibited activities': 'Activités interdites',
    'Intellectual property': 'Propriété intellectuelle',
    'Limitation of liability': 'Limitation de responsabilité',
    'Changes to these terms': 'Modifications de ces conditions',
    'Legal information': 'Informations juridiques',
    'The standards for using rifKANDO.': 'Les règles d’utilisation de rifKANDO.',
    'These Terms of Service explain the agreement between you and rifKANDO when you access the platform, buy, sell, or use its marketplace tools.': 'Ces Conditions d’utilisation expliquent l’accord entre vous et rifKANDO lorsque vous accédez à la plateforme, achetez, vendez ou utilisez ses outils de place de marché.',
    'Last updated: March 2026': 'Dernière mise à jour : mars 2026',
    'Legal contact': 'Contact juridique',
    'Terms navigation': 'Navigation des conditions',
    'On this page': 'Sur cette page',
    'Contact information': 'Informations de contact',
    'Read these terms before you use the marketplace.': 'Lisez ces conditions avant d’utiliser la place de marché.',
    'They cover account responsibilities, marketplace activity, payments, refunds, and the standards that help keep rifKANDO useful and safe for everyone.': 'Elles couvrent les responsabilités du compte, l’activité de la place de marché, les paiements, les remboursements et les règles qui permettent à rifKANDO de rester utile et sûre pour tous.',
    'Fees and pricing': 'Frais et tarifs',
    'Questions about these terms?': 'Des questions sur ces conditions ?',
    'Contact us at ': 'Contactez-nous à l’adresse ',
    ' and include the context of your question.': ' en précisant le contexte de votre demande.',
    'Contact us': 'Nous contacter',
    'By accessing or using rifKANDO, you agree to be bound by these Terms of Service. If you do not agree to these terms, please do not use our platform.': 'En accédant à rifKANDO ou en l’utilisant, vous acceptez d’être lié par les présentes Conditions d’utilisation. Si vous ne les acceptez pas, veuillez ne pas utiliser notre plateforme.',
    'rifKANDO connects buyers, sellers, instructors, food makers, and professionals. The active sections are Products, FINDiT, Services, Courses, and Food Market. Each section has its own listing, request, delivery, learning, or payment flow.': 'rifKANDO met en relation acheteurs, vendeurs, formateurs, producteurs alimentaires et professionnels. Les sections actives sont Produits, Trouvez-le, Services, Cours et Marché alimentaire. Chaque section possède son propre parcours de publication, demande, livraison, apprentissage ou paiement.',
    'You must create an account to use certain features. You are responsible for maintaining the security of your account and for all activities that occur under your account.': 'Vous devez créer un compte pour utiliser certaines fonctionnalités. Vous êtes responsable de la sécurité de votre compte et de toutes les activités qui y sont effectuées.',
    'When you purchase an item on rifKANDO, you agree to pay the listed price plus any applicable fees. Sellers agree to deliver the item as described and within the stated timeframe.': 'Lorsque vous achetez un article sur rifKANDO, vous acceptez de payer le prix affiché et les frais applicables. Les vendeurs s’engagent à livrer l’article tel que décrit et dans le délai annoncé.',
    'Products, Food Market, and FINDiT orders currently use cash on delivery where offered. Services and courses use the payment instructions displayed in their purchase flow; a payment submission is not access or acceptance until rifKANDO verifies it. The 5% marketplace commission and any delivery charge are shown in the relevant workflow.': 'Les commandes Produits, Marché alimentaire et Trouvez-le utilisent actuellement le paiement à la livraison lorsqu’il est proposé. Les services et les cours utilisent les instructions de paiement affichées pendant l’achat ; une preuve de paiement ne donne pas accès et ne vaut pas acceptation avant vérification par rifKANDO. La commission de 5 % et les frais de livraison éventuels sont affichés dans le parcours concerné.',
    'Cancellation, refusal, dispute, and refund handling depends on the applicable order type and stage. rifKANDO reviews eligible requests through the relevant marketplace workflow; no fixed refund period is promised where payment has not been collected by rifKANDO.': 'Le traitement des annulations, refus, litiges et remboursements dépend du type de commande et de son étape. rifKANDO examine les demandes éligibles dans le parcours concerné ; aucun délai fixe de remboursement n’est promis lorsque rifKANDO n’a pas encaissé le paiement.',
    'You may not use our platform for illegal activities, to sell prohibited items, or to harass other users. Violations may result in account suspension or termination.': 'Vous ne pouvez pas utiliser notre plateforme pour des activités illégales, vendre des articles interdits ou harceler d’autres utilisateurs. Toute violation peut entraîner la suspension ou la fermeture du compte.',
    'rifKANDO and its content are protected by copyright, trademark, and other laws. You may not copy, modify, or distribute our content without permission.': 'rifKANDO et son contenu sont protégés par le droit d’auteur, les marques et d’autres lois. Vous ne pouvez pas copier, modifier ou distribuer notre contenu sans autorisation.',
    'rifKANDO is not liable for any damages arising from your use of our platform. We provide the platform "as is" without warranties of any kind.': 'rifKANDO ne peut être tenu responsable des dommages résultant de votre utilisation de la plateforme. La plateforme est fournie telle quelle, sans garantie d’aucune sorte.',
    'We may modify these terms at any time. Continued use of the platform constitutes acceptance of the modified terms.': 'Nous pouvons modifier ces conditions à tout moment. La poursuite de l’utilisation de la plateforme vaut acceptation des conditions modifiées.',
  }
  const localize = (english, arabic) => {
    if (i18n.resolvedLanguage === 'ar') return arabic
    return i18n.resolvedLanguage === 'fr' ? (frenchCopy[english] || english) : english
  }
  const termsSections = [
    { id: 'acceptance', title: localize('Acceptance of terms', 'قبول الشروط'), text: localize('By accessing or using rifKANDO, you agree to be bound by these Terms of Service. If you do not agree to these terms, please do not use our platform.', 'عند دخولك إلى rifKANDO أو استخدامك لها، فإنك توافق على الالتزام بشروط الخدمة هذه. إذا لم توافق عليها، فيرجى عدم استخدام المنصة.') },
    { id: 'service', title: localize('Description of service', 'وصف الخدمة'), text: localize('rifKANDO connects buyers, sellers, instructors, food makers, and professionals. The active sections are Products, FINDiT, Services, Courses, and Food Market. Each section has its own listing, request, delivery, learning, or payment flow.', 'تربط rifKANDO المشترين والبائعين والمدرّسين وصنّاع الطعام والمحترفين. الأقسام النشطة هي المنتجات وFINDiT والخدمات والدورات وسوق الطعام. ولكل قسم مسار خاص به للإعلان أو الطلب أو التوصيل أو التعلم أو الدفع.') },
    { id: 'accounts', title: localize('User accounts', 'حسابات المستخدمين'), text: localize('You must create an account to use certain features. You are responsible for maintaining the security of your account and for all activities that occur under your account.', 'يجب إنشاء حساب لاستخدام بعض المزايا. أنت مسؤول عن الحفاظ على أمان حسابك وعن جميع الأنشطة التي تتم من خلاله.') },
    { id: 'buying-selling', title: localize('Buying and selling', 'الشراء والبيع'), text: localize('When you purchase an item on rifKANDO, you agree to pay the listed price plus any applicable fees. Sellers agree to deliver the item as described and within the stated timeframe.', 'عند شراء سلعة على rifKANDO، توافق على دفع السعر المعروض وأي رسوم مطبقة. ويوافق البائعون على تسليم السلعة كما وُصفت وضمن المدة المحددة.') },
    { id: 'payments', title: localize('Payments and fees', 'المدفوعات والرسوم'), text: localize('Products, Food Market, and FINDiT orders currently use cash on delivery where offered. Services and courses use the payment instructions displayed in their purchase flow; a payment submission is not access or acceptance until rifKANDO verifies it. The 5% marketplace commission and any delivery charge are shown in the relevant workflow.', 'تستخدم طلبات المنتجات وسوق الطعام وFINDiT حاليًا الدفع عند الاستلام عندما يكون متاحًا. تستخدم الخدمات والدورات تعليمات الدفع المعروضة في مسار الشراء؛ ولا يمنح إرسال إثبات الدفع وصولًا أو قبولًا إلى أن تتحقق rifKANDO منه. تظهر عمولة السوق البالغة 5% وأي رسوم توصيل في المسار المعني.') },
    { id: 'refunds', title: localize('Cancellations and refunds', 'الإلغاءات والاستردادات'), text: localize('Cancellation, refusal, dispute, and refund handling depends on the applicable order type and stage. rifKANDO reviews eligible requests through the relevant marketplace workflow; no fixed refund period is promised where payment has not been collected by rifKANDO.', 'تعتمد معالجة الإلغاء والرفض والنزاع والاسترداد على نوع الطلب ومرحلته. تراجع rifKANDO الطلبات المؤهلة عبر مسار السوق المعني، ولا يتم الوعد بمدة استرداد ثابتة عندما لا تكون rifKANDO قد حصّلت الدفع.') },
    { id: 'prohibited', title: localize('Prohibited activities', 'الأنشطة المحظورة'), text: localize('You may not use our platform for illegal activities, to sell prohibited items, or to harass other users. Violations may result in account suspension or termination.', 'لا يجوز استخدام منصتنا في أنشطة غير قانونية أو لبيع سلع محظورة أو لمضايقة مستخدمين آخرين. وقد تؤدي المخالفات إلى تعليق الحساب أو إنهائه.') },
    { id: 'property', title: localize('Intellectual property', 'الملكية الفكرية'), text: localize('rifKANDO and its content are protected by copyright, trademark, and other laws. You may not copy, modify, or distribute our content without permission.', 'تحمي قوانين حقوق النشر والعلامات التجارية وغيرها rifKANDO ومحتواها. لا يجوز نسخ محتوانا أو تعديله أو توزيعه دون إذن.') },
    { id: 'liability', title: localize('Limitation of liability', 'حدود المسؤولية'), text: localize('rifKANDO is not liable for any damages arising from your use of our platform. We provide the platform "as is" without warranties of any kind.', 'لا تتحمل rifKANDO مسؤولية الأضرار الناتجة عن استخدامك للمنصة. نقدم المنصة كما هي دون ضمانات من أي نوع.') },
    { id: 'changes', title: localize('Changes to these terms', 'تغييرات على هذه الشروط'), text: localize('We may modify these terms at any time. Continued use of the platform constitutes acceptance of the modified terms.', 'يجوز لنا تعديل هذه الشروط في أي وقت. ويعني استمرارك في استخدام المنصة قبولك للشروط المعدلة.') },
  ]
  return (
    <main className="terms-page">
      <section className="terms-hero">
        <div className="container terms-hero-content">
          <p className="terms-eyebrow"><ScaleIcon aria-hidden="true" />{localize('Legal information', 'معلومات قانونية')}</p>
          <h1>{localize('The standards for using rifKANDO.', 'معايير استخدام rifKANDO.')}</h1>
          <p>{localize('These Terms of Service explain the agreement between you and rifKANDO when you access the platform, buy, sell, or use its marketplace tools.', 'توضح شروط الخدمة هذه الاتفاق بينك وبين rifKANDO عند دخولك إلى المنصة أو الشراء أو البيع أو استخدام أدوات السوق الخاصة بها.')}</p>
          <div className="terms-meta"><span>{localize('Last updated: March 2026', 'آخر تحديث: مارس 2026')}</span><span aria-hidden="true">•</span><a href="#contact">{localize('Legal contact', 'التواصل القانوني')}</a></div>
        </div>
      </section>

      <div className="container terms-layout">
        <aside className="terms-navigation" aria-label={localize('Terms navigation', 'تنقل شروط الخدمة')}>
          <p>{localize('On this page', 'في هذه الصفحة')}</p>
          {termsSections.map((section) => <a key={section.id} href={`#${section.id}`}>{section.title}</a>)}
          <a href="#contact">{localize('Contact information', 'معلومات التواصل')}</a>
        </aside>

        <div className="terms-content">
          <section className="terms-intro-card">
            <ShieldCheckIcon aria-hidden="true" />
            <div><h2>{localize('Read these terms before you use the marketplace.', 'اقرأ هذه الشروط قبل استخدام السوق.')}</h2><p>{localize('They cover account responsibilities, marketplace activity, payments, refunds, and the standards that help keep rifKANDO useful and safe for everyone.', 'تغطي مسؤوليات الحساب ونشاط السوق والمدفوعات والاستردادات والمعايير التي تساعد على إبقاء rifKANDO مفيدة وآمنة للجميع.')}</p></div>
            <Link to="/pricing">{localize('Fees and pricing', 'الرسوم والأسعار')} <ArrowRightIcon aria-hidden="true" /></Link>
          </section>

          <div className="terms-policy-card">
            {termsSections.map((section, index) => (
              <section id={section.id} className="terms-section" key={section.id}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                <div><h2>{section.title}</h2><p>{section.text}</p></div>
              </section>
            ))}
            <section id="contact" className="terms-contact">
              <DocumentTextIcon aria-hidden="true" />
              <div><h2>{localize('Questions about these terms?', 'أسئلة حول هذه الشروط؟')}</h2><p>{localize('Contact us at ', 'تواصل معنا عبر ')}<a href={SUPPORT_MAILTO}>{SUPPORT_EMAIL}</a>{localize(' and include the context of your question.', ' وأرفق تفاصيل سؤالك.')}</p></div>
              <Link to="/contact">{localize('Contact us', 'تواصل معنا')} <ArrowRightIcon aria-hidden="true" /></Link>
            </section>
          </div>
        </div>
      </div>

      <style>{`
        .terms-page { background: #f7fafc; color: var(--color-brand-ink); min-height: calc(100vh - 80px); padding-bottom: 5rem; }
        .terms-hero { background: linear-gradient(125deg, #07182f, var(--color-brand-ink) 58%, #164a78 145%); color: #fff; overflow: hidden; position: relative; }
        .terms-hero::after { background: radial-gradient(circle, rgba(99,184,243,.28), transparent 68%); content: ''; height: 32rem; position: absolute; right: -12rem; top: -17rem; width: 32rem; }
        .terms-hero-content { max-width: 49rem; padding: clamp(4rem, 8vw, 6.5rem) 0; position: relative; z-index: 1; }
        .terms-eyebrow { align-items: center; color: #c9e9ff; display: flex; font-size: .76rem; font-weight: 800; gap: .5rem; letter-spacing: .1em; margin: 0 0 1rem; text-transform: uppercase; }
        .terms-eyebrow svg { height: 1.15rem; width: 1.15rem; }
        .terms-hero h1 { color: #fff; font-size: clamp(2.35rem, 5vw, 4.2rem); letter-spacing: -.055em; line-height: 1.04; margin: 0; }
        .terms-hero > .container > p:not(.terms-eyebrow) { color: #e5f4ff; font-size: 1.08rem; line-height: 1.75; margin: 1.25rem 0 0; }
        .terms-meta { align-items: center; color: #c9e9ff; display: flex; flex-wrap: wrap; font-size: .9rem; gap: .65rem; margin-top: 1.5rem; }
        .terms-meta a { color: #fff; font-weight: 800; text-decoration: underline; text-underline-offset: .2rem; }
        .terms-layout { align-items: start; display: grid; gap: clamp(1.5rem, 4vw, 3.5rem); grid-template-columns: minmax(11rem, 14rem) minmax(0, 1fr); margin-top: clamp(2rem, 5vw, 4rem); }
        .terms-navigation { border-left: 1px solid #d9e4ed; display: flex; flex-direction: column; gap: .15rem; padding: .05rem 0; position: sticky; top: 6.5rem; }
        .terms-navigation p { color: var(--color-brand-ink); font-size: .72rem; font-weight: 850; letter-spacing: .1em; margin: 0 0 .6rem; padding-left: .75rem; text-transform: uppercase; }
        .terms-navigation a { border-left: 2px solid transparent; color: #5d6d80; font-size: .85rem; line-height: 1.35; margin-left: -1px; padding: .4rem .75rem; text-decoration: none; }
        .terms-navigation a:hover, .terms-navigation a:focus-visible { border-color: var(--color-brand-blue); color: var(--color-brand-ink); outline: 0; }
        .terms-content { min-width: 0; }
        .terms-intro-card { align-items: center; background: #fff; border: 1px solid #e2ebf3; border-radius: 1rem; display: grid; gap: 1rem; grid-template-columns: auto minmax(0, 1fr) auto; margin-bottom: 1.25rem; padding: 1.2rem; }
        .terms-intro-card > svg { background: var(--color-brand-soft); border-radius: .7rem; color: var(--color-brand-ink); height: 2.6rem; padding: .6rem; width: 2.6rem; }
        .terms-intro-card h2 { font-size: 1rem; margin: 0 0 .3rem; }
        .terms-intro-card p { color: #607084; line-height: 1.55; margin: 0; }
        .terms-intro-card a, .terms-contact > a { align-items: center; background: var(--color-brand-ink); border-radius: .65rem; color: #fff; display: inline-flex; font-size: .84rem; font-weight: 800; gap: .4rem; padding: .7rem .85rem; text-decoration: none; white-space: nowrap; }
        .terms-intro-card a svg, .terms-contact > a svg { height: .95rem; width: .95rem; }
        .terms-policy-card { background: #fff; border: 1px solid #e2ebf3; border-radius: 1.2rem; box-shadow: 0 14px 36px rgba(10,27,53,.06); overflow: hidden; }
        .terms-section { display: grid; gap: 1rem; grid-template-columns: 2.25rem minmax(0, 1fr); padding: clamp(1.35rem, 4vw, 2.25rem); scroll-margin-top: 6.5rem; }
        .terms-section + .terms-section { border-top: 1px solid #e8eef4; }
        .terms-section > span { color: var(--color-brand-ink); font-size: .76rem; font-weight: 900; letter-spacing: .1em; padding-top: .3rem; }
        .terms-section h2 { font-size: clamp(1.2rem, 2vw, 1.55rem); letter-spacing: -.025em; line-height: 1.2; margin: 0 0 .65rem; text-transform: capitalize; }
        .terms-section p { color: #56667a; line-height: 1.75; margin: 0; }
        .terms-contact { align-items: center; background: var(--color-brand-ink); color: #fff; display: grid; gap: 1rem; grid-template-columns: auto minmax(0, 1fr) auto; padding: clamp(1.35rem, 4vw, 2rem); scroll-margin-top: 6.5rem; }
        .terms-contact > svg { color: var(--color-brand-blue); height: 2rem; width: 2rem; }
        .terms-contact h2 { font-size: 1.2rem; margin: 0 0 .35rem; }
        .terms-contact p { color: var(--color-primary-light); line-height: 1.55; margin: 0; }
        .terms-contact p a { color: #fff; font-weight: 800; }
        .terms-contact > a { background: #fff; color: var(--color-brand-ink); }
        @media (max-width: 900px) { .terms-layout { grid-template-columns: 1fr; } .terms-navigation { background: #fff; border: 1px solid #e2ebf3; border-radius: .9rem; flex-direction: row; flex-wrap: wrap; padding: .85rem; position: static; } .terms-navigation p { flex-basis: 100%; padding: 0; } .terms-navigation a { background: #f7fafc; border: 1px solid #e2ebf3; border-radius: 99px; font-size: .78rem; margin: 0; padding: .4rem .65rem; } }
        @media (max-width: 680px) { .terms-hero-content { padding: 3.7rem 0; } .terms-intro-card, .terms-contact { align-items: flex-start; grid-template-columns: auto minmax(0, 1fr); } .terms-intro-card > a, .terms-contact > a { grid-column: 1 / -1; justify-content: center; width: 100%; } .terms-section { grid-template-columns: 1.7rem minmax(0, 1fr); padding: 1.35rem; } }
      `}</style>
    </main>
  )
}

export default TermsPage

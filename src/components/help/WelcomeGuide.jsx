import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import ThunderboltChat from './ThunderboltChat'

const guideCopy = {
  en: { title: 'New to rifKANDO?', lead: 'Tell us what you want to do. We’ll point you to the right place.', browse: 'Browse products', find: 'Request an item', sell: 'Start selling', help: 'Get help in your language' },
  fr: { title: 'Vous découvrez rifKANDO ?', lead: 'Choisissez ce que vous souhaitez faire pour trouver le bon point de départ.', browse: 'Voir les produits', find: 'Rechercher un article', sell: 'Commencer à vendre', help: 'Obtenir de l’aide dans votre langue' },
  ar: { title: 'جديد على rifKANDO؟', lead: 'اختر ما تريد فعله لتصل مباشرة إلى القسم المناسب.', browse: 'تصفّح المنتجات', find: 'اطلب منتجًا تبحث عنه', sell: 'ابدأ البيع', help: 'احصل على المساعدة بلغتك' },
}

export default function WelcomeGuide() {
  const { i18n } = useTranslation()
  const copy = guideCopy[i18n.resolvedLanguage] ?? guideCopy.en
  return (
    <section className="container rifkando-welcome-guide" aria-labelledby="rifkando-welcome-guide-title">
      <div className="rifkando-welcome-guide__card">
        <h2 id="rifkando-welcome-guide-title">{copy.title}</h2>
        <p>{copy.lead}</p>
        <div className="rifkando-welcome-guide__links">
          <Link to="/products">{copy.browse}</Link>
          <Link to="/findit">{copy.find}</Link>
          <Link to="/choose-seller-type">{copy.sell}</Link>
          <Link to="/help">{copy.help}</Link>
        </div>
        <ThunderboltChat />
      </div>
    </section>
  )
}

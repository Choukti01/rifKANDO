import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../../services/api';
import { finditCategoryKeys } from '../../../utils/finditDiscovery';
import './SellerGrowth.css';

const copy = {
  en: ['Seller growth','Last 30 days · UTC','Profile visits','Listing visits','Stock alerts','Orders to confirm','Signed-in visits since tracking began. Your own visits are excluded. Repeat visits can count.','Current FINDit demand','Open requests you haven’t answered, by category','See matches','Published listings','Low stock first · up to 3 units','Visits','Delivered / COD orders','Completed / service requests','Verified / course transfers','Stock','Out of stock · check availability','Low stock · check availability','Add a cover image','Expand the short description','Visits but no orders · review price and details','Manage','No published listings yet.','No unanswered requests right now.','Insights temporarily unavailable','Retry','Show more','Rates reflect the current outcome of orders started in this period, including pending orders. They are not visitor conversion rates.','Loading insights…'],
  fr: ['Croissance des ventes','30 derniers jours · UTC','Visites du profil','Visites des annonces','Alertes de stock','Commandes à confirmer','Visites des membres connectés depuis le début du suivi, hors vos propres visites. Les retours peuvent compter.','Demande actuelle sur FINDit','Demandes ouvertes sans réponse de votre part, par catégorie','Voir les suggestions','Annonces publiées','Stocks faibles en premier · 3 unités ou moins','Visites','Livrées / commandes à la livraison','Terminées / demandes de service','Vérifiés / virements de cours','Stock','Rupture · vérifiez la disponibilité','Stock faible · vérifiez la disponibilité','Ajoutez une image de couverture','Précisez la description','Des visites sans commande · vérifiez le prix et les détails','Gérer','Aucune annonce publiée.','Aucune demande en attente de votre réponse.','Statistiques temporairement indisponibles','Réessayer','Voir plus','Les taux reflètent le résultat actuel des commandes lancées sur la période, y compris celles en attente. Ils ne mesurent pas la conversion des visiteurs.','Chargement des statistiques…'],
  ar: ['نمو المبيعات','آخر 30 يومًا · UTC','زيارات الملف الشخصي','زيارات الإعلانات','تنبيهات المخزون','طلبات تنتظر التأكيد','زيارات المسجّلين منذ بدء التتبع، باستثناء زياراتك. قد تُحتسب الزيارات المتكررة.','الطلب الحالي في جدها','الطلبات المفتوحة التي لم تقدّم لها عرضًا حسب الفئة','عرض الاقتراحات','الإعلانات المنشورة','المخزون المنخفض أولًا · 3 وحدات أو أقل','الزيارات','المسلّمة / طلبات الدفع عند الاستلام','المكتملة / طلبات الخدمات','المؤكدة / تحويلات الدورات','المخزون','نفد المخزون · تحقق من التوفر','المخزون منخفض · تحقق من التوفر','أضف صورة غلاف','أضف تفاصيل إلى الوصف','زيارات دون طلبات · راجع السعر والتفاصيل','إدارة','لا توجد إعلانات منشورة بعد.','لا توجد طلبات تنتظر عرضك حاليًا.','الإحصاءات غير متاحة مؤقتًا','إعادة المحاولة','عرض المزيد','تعكس النسب الوضع الحالي للطلبات التي بدأت خلال الفترة، بما فيها المعلّقة، ولا تمثل نسبة الزوار الذين اشتروا.','جارٍ تحميل الإحصاءات…']
};
const actions = { out: 17, low: 18, cover: 19, details: 20, review: 21 };
const outcomes = { product: 13, service: 14, course: 15 };

export default function SellerGrowth({ owner, onPublished }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.split('-')[0];
  const labels = copy[lang] || copy.en;
  const fmt = n => Number(n).toLocaleString(lang);
  const [data, setData] = useState(null);
  const [retry, setRetry] = useState(0);
  const [size, setSize] = useState(5);
  useEffect(() => {
    let current = true;
    api.get('/seller/growth').then(({ data: result }) => {
      if (!current) return;
      if (!Array.isArray(result?.listings) || !Array.isArray(result?.demand)) return setData(false);
      setData(result);
      onPublished({ owner, value: result.listings.length > 0 });
    }).catch(() => { if (current) setData(false); });
    return () => { current = false; };
  }, [retry, owner, onPublished]);
  if (!data) return <div className="sg" role="status">{data === null ? labels[29] :
    <>{labels[25]} <button onClick={() => { setData(null); setRetry(n => n + 1); }}>{labels[26]}</button></>}</div>;
  const { listings, profile, demand } = data;
  const metrics = [profile, listings.reduce((sum, row) => sum + row.views, 0),
    listings.filter(row => row.action === 'out' || row.action === 'low').length];
  const category = name => {
    const key = finditCategoryKeys[name];
    return key === 'food' ? t('catalogDiscovery.foodCategory') : key ? t('findit.form.categories.' + key) : name;
  };
  return <section className="sg" aria-labelledby="growth-title">
    <div className="sg-head"><h3 id="growth-title">{labels[0]}</h3><span>{labels[1]}</span></div>
    <div className="sg-grid">{metrics.map((value, i) =>
      <div key={i}><span>{labels[i+2]}</span><strong>{fmt(value)}</strong></div>)}</div>
    <p>{labels[6]}</p>
    <h4>{labels[10]}</h4>
    {!listings.length ? <p>{labels[23]}</p> : <>
      <p>{labels[11]}</p>
      {listings.slice(0,size).map(item => {
        const { id, title, section, kind, action, stock, views, wins, attempts } = item;
        const path = section === 'mida' ? 'food-market' : section + '/' + id + '/edit';
        return <article key={kind + id}>
          <div><strong dir="auto">{title}</strong>
            {action && <div className="sg-tip">{labels[actions[action]]}</div>}
            {stock !== null && <span>{labels[16]}: {fmt(stock)}</span>}
          </div>
          <div>{labels[12]}: {fmt(views)}<br/>{labels[outcomes[kind]]}: <bdi>{fmt(wins)}/{fmt(attempts)}
            {attempts > 0 && ' · ' + (wins / attempts).toLocaleString(lang, { style: 'percent', maximumFractionDigits: 1 })}</bdi></div>
          <Link to={'/seller/dashboard/' + path} aria-label={labels[22] + ': ' + title}>{labels[22]}</Link>
        </article>;
      })}
      {size < listings.length && <button onClick={() => setSize(n => n + 10)}>{labels[27]}</button>}
      <p>{labels[28]}</p>
    </>}
    <div className="sg-demand">
      <h4>{labels[7]}</h4><p>{demand.length ? labels[8] : labels[24]}</p>
      {demand.map(row => <span key={row.category}>{category(row.category)} · {fmt(row.requests)}</span>)}
      <div><Link to="/seller/dashboard/findit">{labels[9]}</Link></div>
    </div>
  </section>;
}

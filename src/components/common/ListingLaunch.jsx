import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getImageUrl } from '../../utils/imageUtils';
import { listingPath } from '../../utils/listingDraft';
import './listingLaunch.css';

const copy = {
  en: { draft: 'Draft saves on this device as you work. It is not published.', restored: 'Draft restored from this device.', unavailable: 'Draft saving is unavailable. Keep this tab open until you publish.', preview: 'Preview for buyers', notPublished: 'Private preview. Nothing is published yet.', untitled: 'Your listing title', noPhoto: 'Add a cover photo', published: 'Your listing is published', view: 'View listing', share: 'Share listing', manage: 'Manage listings', copied: 'Link copied.', copyManually: 'Copy the link below.', link: 'Public listing link', details: 'Details and price', photos: 'Cover and photos', review: 'Review before publishing', upload: 'Wait for the upload to finish.', shop: 'Sell a product', food: 'List food', noStock: 'Out of stock' },
  fr: { draft: 'Le brouillon est enregistré sur cet appareil, sans publication.', restored: 'Brouillon restauré depuis cet appareil.', unavailable: 'Le brouillon ne peut pas être enregistré. Gardez cet onglet ouvert jusqu’à la publication.', preview: 'Aperçu pour les acheteurs', notPublished: 'Aperçu privé. Rien n’est encore publié.', untitled: 'Titre de votre annonce', noPhoto: 'Ajoutez une photo de couverture', published: 'Votre annonce est publiée', view: 'Voir l’annonce', share: 'Partager l’annonce', manage: 'Gérer les annonces', copied: 'Lien copié.', copyManually: 'Copiez le lien ci-dessous.', link: 'Lien public de l’annonce', details: 'Détails et prix', photos: 'Couverture et photos', review: 'Vérifiez avant de publier', upload: 'Attendez la fin du téléversement.', shop: 'Vendre un produit', food: 'Publier une annonce alimentaire', noStock: 'Rupture de stock' },
  ar: { draft: 'تُحفظ المسودة على هذا الجهاز دون نشرها.', restored: 'تم استرجاع المسودة من هذا الجهاز.', unavailable: 'تعذّر حفظ المسودة. اترك هذه الصفحة مفتوحة حتى تنشر الإعلان.', preview: 'معاينة الإعلان للمشترين', notPublished: 'معاينة خاصة. لم يُنشر الإعلان بعد.', untitled: 'عنوان إعلانك', noPhoto: 'أضف صورة غلاف', published: 'تم نشر إعلانك', view: 'عرض الإعلان', share: 'مشاركة الإعلان', manage: 'إدارة الإعلانات', copied: 'تم نسخ الرابط.', copyManually: 'انسخ الرابط أدناه.', link: 'الرابط العام للإعلان', details: 'التفاصيل والسعر', photos: 'الغلاف والصور', review: 'راجع الإعلان قبل نشره', upload: 'انتظر اكتمال رفع الملفات.', shop: 'بيع منتج', food: 'نشر إعلان للمأكولات', noStock: 'غير متوفر حالياً' },
};

function useCopy() {
  const { i18n } = useTranslation();
  const language = (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0];
  return { labels: copy[language] || copy.en, language };
}

export function FirstListingActions({ canCreateProduct }) {
  const { labels } = useCopy();
  return <div className="listing-launch__actions">
    {canCreateProduct && <Link className="seller-primary-action" to="/seller/dashboard/products/add">{labels.shop}</Link>}
    <Link className="seller-primary-action" to="/seller/dashboard/food-market/add">{labels.food}</Link>
  </div>;
}

export function ListingDraftGuide({ draftState, detailsReady, photosReady }) {
  const { labels } = useCopy();
  return <aside className="listing-launch">
    <ol className="listing-launch__steps">
      {[{ text: labels.details, ready: detailsReady }, { text: labels.photos, ready: photosReady }, { text: labels.review }].map(({ text, ready }, index) =>
        <li key={text}><span aria-hidden="true">{index + 1}</span>{text}{ready && <span aria-label="✓">✓</span>}</li>)}
    </ol>
    <p role="status">{draftState === 'unavailable' ? labels.unavailable : draftState === 'restored' ? labels.restored : labels.draft}</p>
  </aside>;
}

export function ListingPreview({ form, media, facts = [], uploading }) {
  const { labels, language } = useCopy();
  const title = form.title.trim() || labels.untitled;
  const cover = media[0]?.type === 'image' ? getImageUrl(media[0].url) : null;
  const price = Number(form.price);
  return <details className="listing-launch listing-launch__preview">
    <summary>{labels.preview}</summary>
    <p>{labels.notPublished}</p>
    <div className="listing-launch__preview-body">
      {cover ? <img src={cover} alt="" loading="lazy" /> : <div className="listing-launch__photo">{labels.noPhoto}</div>}
      <div>
        <h3 dir="auto">{title}</h3>
        {price > 0 && Number.isFinite(price) && <strong>{new Intl.NumberFormat(language, { style: 'currency', currency: 'MAD' }).format(price)}</strong>}
        {[form.origin_city.trim(), ...facts, form.stock.trim() && Number(form.stock) === 0 ? labels.noStock : ''].filter(Boolean).map((fact, index) => <p key={index} dir="auto">{fact}</p>)}
        {form.description.trim() && <p className="listing-launch__description" dir="auto">{form.description.trim()}</p>}
      </div>
    </div>
    {uploading && <p role="status">{labels.upload}</p>}
  </details>;
}

export function ListingPublished({ product, managePath }) {
  const { labels } = useCopy();
  const [message, setMessage] = useState('');
  const [showLink, setShowLink] = useState(false);
  const heading = useRef(null);
  const path = listingPath(product.id);
  const url = path ? new URL(path, window.location.origin).href : null;
  useEffect(() => { heading.current?.focus(); }, []);
  const share = async () => {
    if (!url) return;
    try {
      if (navigator.share) {
        await navigator.share({ title: product.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setMessage(labels.copied);
    } catch (error) {
      if (error.name !== 'AbortError') { setShowLink(true); setMessage(labels.copyManually); }
    }
  };
  return <section className="listing-launch listing-launch__published">
    <h2 ref={heading} tabIndex={-1}>{labels.published}</h2><p dir="auto">{product.title}</p>
    <div className="listing-launch__actions">
      {path && <><Link className="btn btn-primary" to={path}>{labels.view}</Link><button className="btn btn-outline" type="button" onClick={share}>{labels.share}</button></>}
      <Link className="btn btn-outline" to={managePath}>{labels.manage}</Link>
    </div>
    {showLink && <input className="listing-launch__share-link" dir="ltr" aria-label={labels.link} value={url} readOnly onFocus={event => event.currentTarget.select()} />}
    {message && <p role="status">{message}</p>}
  </section>;
}

import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import MediaUploader from '../../../components/MediaUploader';
import api from '../../../services/api';
import { useMidaI18n } from '../../../i18n/midaI18n';
import useAuth from '../../../hooks/useAuth';
import useListingComposer from '../../../hooks/useListingComposer';
import { ListingDraftGuide, ListingPreview, ListingPublished } from '../../../components/common/ListingLaunch';
import { GuideHint } from '../../../components/onboarding/Guide';
import { useGuideListingCreated } from '../../../components/onboarding/guideStore';

const categories = { market: ['produce', 'oil_olives', 'honey_bees', 'dairy_eggs', 'pantry', 'spices_herbs'], kitchen: ['meals', 'bakery_sweets', 'drinks', 'catering'] };
const units = ['kg', 'g', 'litre', 'ml', 'jar', 'bottle', 'basket', 'piece', 'portion', 'tray'];
const storage = ['fresh', 'ambient', 'refrigerated', 'frozen'];

const defaults = { title: '', description: '', price: '', stock: '', origin_city: '', preparation_days: '1', food_channel: 'market', category: 'produce', food_unit: 'kg', food_origin: '', food_storage: 'fresh', ingredients: '', allergen_notes: '', pickup_available: false, food_confirmed: false };
const AddMidaForm = ({ userId }) => {
  const guideListingCreated = useGuideListingCreated();
  const { mida, language } = useMidaI18n();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const { form, setForm, media, setMedia, published, complete, draftState, uploading, setUploading, submitting } =
    useListingComposer(userId, 'food-market', defaults);
  const showError = (message) => { setErrorMessage(message); toast.error(message); };
  const publishFailed = language === 'ar' ? 'تعذّر نشر الإعلان.' : language === 'fr' ? 'Impossible de publier cette annonce.' : 'Unable to publish this listing.';
  const visibleCategories = useMemo(() => categories[form.food_channel], [form.food_channel]);
  const change = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((current) => {
      const next = { ...current, [name]: type === 'checkbox' ? checked : value };
      if (name === 'food_channel') next.category = categories[value][0];
      return next;
    });
  };
  const submit = async (event) => {
    event.preventDefault();
    if (submitting.current || uploading) return;
    setErrorMessage('');
    const title = form.title.trim(); const description = form.description.trim(); const origin = form.origin_city.trim(); const foodOrigin = form.food_origin.trim();
    const price = Number(form.price); const stock = Number(form.stock);
    if (title.length < 2 || description.length < 10 || origin.length < 2 || foodOrigin.length < 2) return showError(language === 'ar' ? 'أكمل معلومات الإعلان الأساسية.' : language === 'fr' ? 'Complétez les informations essentielles.' : 'Complete the essential listing information.');
    if (!Number.isFinite(price) || price <= 0 || form.stock === '' || !Number.isInteger(stock) || stock < 0) return showError(language === 'ar' ? 'تحقق من السعر والكمية.' : language === 'fr' ? 'Vérifiez le prix et la quantité.' : 'Check the price and available quantity.');
    if (media[0]?.type !== 'image') return showError(language === 'ar' ? 'اختر صورة طعام واضحة لتكون غلاف الإعلان.' : language === 'fr' ? 'Choisissez une photo claire comme couverture.' : 'Choose a clear food photo as the cover.');
    if (form.food_channel === 'kitchen' && form.ingredients.trim().length < 2) return showError(language === 'ar' ? 'اكتب مكونات الطبق.' : language === 'fr' ? 'Indiquez les ingrédients du plat.' : 'List the dish ingredients.');
    if (!form.food_confirmed) return showError(language === 'ar' ? 'أكد دقة معلومات الطعام أولاً.' : language === 'fr' ? 'Confirmez l’exactitude des informations.' : 'Confirm that the food information is accurate.');
    submitting.current = true;
    setSaving(true);
    try {
      const response = await api.post('/products', { title, description, price, stock, category: form.category, condition: 'new', origin_city: origin, preparation_days: Number(form.preparation_days), marketplace_section: 'mida', food_channel: form.food_channel, food_unit: form.food_unit, food_origin: foodOrigin, food_storage: form.food_storage, ingredients: form.ingredients.trim(), allergen_notes: form.allergen_notes.trim(), pickup_available: form.pickup_available, media: media.map(({ url, type }) => ({ url, type })) });
      if (response.data.success) { toast.success(mida.created); complete({ id: response.data.product?.id, title }); guideListingCreated(); }
      else showError(publishFailed);
    } catch (error) { const field = error.response?.data?.fields?.[0]; showError(field ? `${field.field}: ${field.message}` : (error.response?.data?.error || publishFailed)); } finally { submitting.current = false; setSaving(false); }
  };
  if (published) return <ListingPublished product={published} managePath="/seller/dashboard/food-market" />;
  const detailsReady = form.title.trim().length >= 2 && form.description.trim().length >= 10 && form.origin_city.trim().length >= 2 &&
    form.food_origin.trim().length >= 2 && Number(form.price) > 0 && form.stock !== '' && Number.isInteger(Number(form.stock)) &&
    Number(form.stock) >= 0 && (form.food_channel !== 'kitchen' || form.ingredients.trim().length >= 2) && form.food_confirmed;
  return <div className="mida-editor"><div className="mida-editor__hero"><span>{mida.name}</span><h2>{mida.createTitle}</h2><p>{mida.createLead}</p></div>
    <ListingDraftGuide draftState={draftState} detailsReady={detailsReady} photosReady={media[0]?.type === 'image'} />
    <GuideHint step="sell_create" next="advance" button="reviewStep" target="guide-food-review" />
    <form onSubmit={submit} className="mida-editor__form">
    <fieldset><legend>{mida.channel}</legend><div className="mida-choice-grid"><label className={form.food_channel === 'market' ? 'selected' : ''}><input type="radio" name="food_channel" value="market" checked={form.food_channel === 'market'} onChange={change} /><strong>{mida.market}</strong><small>{mida.marketLead}</small></label><label className={form.food_channel === 'kitchen' ? 'selected' : ''}><input type="radio" name="food_channel" value="kitchen" checked={form.food_channel === 'kitchen'} onChange={change} /><strong>{mida.kitchens}</strong><small>{mida.kitchensLead}</small></label></div></fieldset>
    <div className="mida-fields"><label>{language === 'ar' ? 'اسم الإعلان' : language === 'fr' ? 'Titre de l’annonce' : 'Listing title'}<input required name="title" value={form.title} onChange={change} maxLength="160" /></label><label>{mida.category}<select name="category" value={form.category} onChange={change}>{visibleCategories.map((key) => <option key={key} value={key}>{mida.categories[key]}</option>)}</select></label><label className="wide">{language === 'ar' ? 'الوصف' : language === 'fr' ? 'Description' : 'Description'}<textarea required name="description" value={form.description} onChange={change} minLength="10" maxLength="5000" rows="4" /></label><label>{mida.price}<input required name="price" value={form.price} onChange={change} type="number" min="0.01" step="0.01" /></label><label>{mida.stock}<input required name="stock" value={form.stock} onChange={change} type="number" min="0" step="1" /></label><label>{mida.unitLabel}<select name="food_unit" value={form.food_unit} onChange={change}>{units.map((key) => <option key={key} value={key}>{mida.units[key]}</option>)}</select></label><label>{mida.storageLabel}<select name="food_storage" value={form.food_storage} onChange={change}>{storage.map((key) => <option key={key} value={key}>{mida.storageOptions[key]}</option>)}</select></label><label>{mida.dispatchCity}<input required name="origin_city" value={form.origin_city} onChange={change} minLength="2" maxLength="100" /></label><label>{mida.preparation}<select name="preparation_days" value={form.preparation_days} onChange={change}>{[0,1,2,3,4,5,7].map((days) => <option key={days} value={days}>{days === 0 ? (language === 'ar' ? 'نفس اليوم' : language === 'fr' ? 'Le jour même' : 'Same day') : `${days} ${language === 'ar' ? 'أيام' : language === 'fr' ? 'jours' : 'days'}`}</option>)}</select></label><label className="wide">{mida.foodOrigin}<input required name="food_origin" value={form.food_origin} onChange={change} minLength="2" maxLength="160" placeholder={mida.foodOriginHint} /></label><label className="wide">{mida.ingredients}<textarea name="ingredients" value={form.ingredients} onChange={change} rows="3" required={form.food_channel === 'kitchen'} /></label><label className="wide">{mida.allergens}<textarea name="allergen_notes" value={form.allergen_notes} onChange={change} rows="2" placeholder={language === 'ar' ? 'مثال: يحتوي على المكسرات أو الحليب، أو لا توجد معلومات.' : language === 'fr' ? 'Ex. contient des noix ou du lait, ou aucun allergène déclaré.' : 'For example: contains nuts or milk, or no allergens declared.'} /></label></div>
    <section className="mida-media"><h3>{mida.media}</h3><MediaUploader onMediaUploaded={setMedia} onUploadStateChange={setUploading} existingMedia={media} maxFiles={10} allowedTypes={['image', 'video']} /></section><label className="mida-check"><input type="checkbox" name="pickup_available" checked={form.pickup_available} onChange={change} />{mida.pickup}</label><label className="mida-check"><input type="checkbox" name="food_confirmed" checked={form.food_confirmed} onChange={change} />{mida.foodSafety}</label><p className="mida-safety">{mida.foodSafetyNote}</p>
    <GuideHint step="sell_preview" id="guide-food-review" />
    <ListingPreview form={form} media={media} uploading={uploading} facts={[form.food_channel === 'market' ? mida.market : mida.kitchens, mida.units[form.food_unit], form.food_origin.trim(), form.ingredients.trim() && `${mida.ingredients}: ${form.ingredients.trim()}`, form.allergen_notes.trim() && `${mida.allergens}: ${form.allergen_notes.trim()}`]} />
    {errorMessage && <p className="listing-launch" role="alert">{errorMessage}</p>}
    <div className="mida-actions"><button disabled={saving || uploading} type="submit">{saving ? mida.publishing : mida.publish}</button><button type="button" disabled={saving || uploading} onClick={() => navigate('/seller/dashboard/food-market')}>{mida.cancel}</button></div>
    </form><style>{`.mida-editor{margin:auto;max-width:900px}.mida-editor__hero{background:linear-gradient(135deg,#073554,#0877bf);border-radius:1.25rem;color:#fff;margin-bottom:1rem;padding:1.5rem}.mida-editor__hero span{color:#bfeeff;font-size:.7rem;font-weight:900;letter-spacing:.13em;text-transform:uppercase}.mida-editor__hero h2{font-size:1.6rem;margin:.4rem 0}.mida-editor__hero p{color:#d9f3ff;margin:0}.mida-editor__form{background:#fff;border:1px solid #dceaf3;border-radius:1.1rem;padding:1.25rem}.mida-editor fieldset{border:0;margin:0 0 1.25rem;padding:0}.mida-editor legend{color:#17384f;font-weight:800;margin-bottom:.7rem}.mida-choice-grid{display:grid;gap:.8rem;grid-template-columns:1fr 1fr}.mida-choice-grid label{border:1px solid #d6e4ec;border-radius:.8rem;cursor:pointer;padding:.9rem}.mida-choice-grid label.selected{border-color:#0877bf;box-shadow:0 0 0 3px rgba(8,119,191,.1)}.mida-choice-grid input{margin-right:.45rem}.mida-choice-grid small,.mida-choice-grid strong{display:block}.mida-choice-grid small{color:#63798b;line-height:1.4;margin-top:.4rem}.mida-fields{display:grid;gap:.9rem;grid-template-columns:1fr 1fr}.mida-fields label{color:#244257;display:grid;font-size:.82rem;font-weight:750;gap:.38rem}.mida-fields .wide{grid-column:1/-1}.mida-fields input,.mida-fields select,.mida-fields textarea{border:1px solid #cfdee7;border-radius:.6rem;color:#152f42;font:inherit;font-weight:400;padding:.65rem;resize:vertical}.mida-media{border-top:1px solid #e5eff4;margin-top:1.25rem;padding-top:1rem}.mida-media h3{font-size:.95rem;margin:0 0 .65rem}.mida-check{align-items:flex-start;color:#355367;display:flex;gap:.55rem;font-size:.82rem;line-height:1.5;margin-top:1rem}.mida-check input{margin-top:.2rem}.mida-safety{background:#f4faff;border-left:3px solid #0877bf;color:#4e687a;font-size:.78rem;line-height:1.5;margin:1rem 0;padding:.75rem}.mida-actions{display:flex;gap:.7rem;margin-top:1.2rem}.mida-actions button{border:0;border-radius:.65rem;cursor:pointer;font:inherit;font-weight:800;min-height:2.8rem;padding:0 1rem}.mida-actions button:first-child{background:#0877bf;color:#fff}.mida-actions button:last-child{background:#edf3f7;color:#38566b}@media(max-width:620px){.mida-choice-grid,.mida-fields{grid-template-columns:1fr}.mida-fields .wide{grid-column:auto}.mida-actions{flex-direction:column}.mida-actions button{width:100%}}`}</style></div>;
};
const AddMidaListing = () => {
  const { user } = useAuth();
  return <AddMidaForm key={user?.id} userId={user?.id} />;
};

export default AddMidaListing;

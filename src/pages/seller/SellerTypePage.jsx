import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import useAuth from '../../hooks/useAuth';
import { GuideHint } from '../../components/onboarding/Guide';
import { useGuide } from '../../components/onboarding/guideStore';
import { ShoppingBagIcon, AcademicCapIcon, WrenchScrewdriverIcon, ShoppingCartIcon, CheckIcon, ArrowRightIcon } from '@heroicons/react/24/outline';

const workspacePath = (sellerType) => (
  sellerType === 'mida' ? '/seller/dashboard/food-market' : '/seller/dashboard'
);

const SellerTypePage = () => {
  const { i18n } = useTranslation();
  const localize = (english, arabic, french = english) => (
    i18n.resolvedLanguage === 'ar' ? arabic : i18n.resolvedLanguage === 'fr' ? french : english
  );
  const [selectedType, setSelectedType] = useState(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { user, updateSellerType } = useAuth();
  const guide = useGuide();

  const sellerTypes = [
    { id: 'product', title: localize('Product Seller', 'بائع منتجات'), icon: ShoppingBagIcon, description: localize('Sell physical products with inventory and COD order management.', 'بع منتجات مادية مع إدارة المخزون وطلبات الدفع عند الاستلام.'), features: [localize('Inventory', 'المخزون'), localize('COD orders', 'طلبات الدفع عند الاستلام'), localize('Shipping details', 'تفاصيل التوصيل')], available: true },
    // Future seller workspaces stay visible without allowing an account to enter
    // a flow that is not operational during the focused launch.
    { id: 'course', title: localize('Course Instructor', 'مدرّس دورات'), icon: AcademicCapIcon, description: localize('Publish structured online courses and lessons.', 'انشر دورات ودروسًا منظمة عبر الإنترنت.'), features: [localize('Courses', 'الدورات'), localize('Lessons', 'الدروس'), localize('Students', 'الطلاب')], available: true },
    { id: 'service', title: localize('Service Provider', 'مقدّم خدمات'), icon: WrenchScrewdriverIcon, description: localize('Create a professional portfolio, offer packages, and manage client requests.', 'أنشئ معرض أعمال احترافيًا، وقدّم باقات، وأدر طلبات العملاء.'), features: [localize('Portfolio', 'معرض الأعمال'), localize('Packages', 'الباقات'), localize('Client requests', 'طلبات العملاء')], available: true },
    { id: 'mida', title: localize('Food Market Seller', 'بائع المأكولات', 'Vendeur du Marché alimentaire'), icon: ShoppingCartIcon, description: localize('Offer local food, ingredients, and prepared dishes with clear food details and COD fulfilment.', 'اعرض المأكولات المحلية والمكونات والأطباق الجاهزة مع معلومات غذائية واضحة والدفع عند الاستلام.', 'Proposez des produits alimentaires locaux, des ingrédients et des plats préparés avec des informations claires et un parcours COD.'), features: [localize('Market food & dishes', 'مأكولات السوق والأطباق', 'Produits du marché et plats'), localize('Food details', 'معلومات الطعام', 'Informations alimentaires'), localize('COD fulfilment', 'الدفع عند الاستلام', 'Exécution COD')], available: true },
  ];

  // If user already has a seller type, redirect to dashboard
  useEffect(() => {
    if (user?.sellerType && user.sellerType !== null && user.sellerType !== '') {
      navigate(workspacePath(user.sellerType), { replace: true });
    }
  }, [user, navigate]);

  const handleContinue = async () => {
    if (!selectedType) return;
    setLoading(true);
    const result = await updateSellerType(selectedType.id);
    if (result.success) {
      if (guide.progress?.step === 'sell_setup') void guide.save({ action: 'advance', step: 'sell_setup' });
      navigate(workspacePath(selectedType.id), { replace: true });
    }
    setLoading(false);
  };

  return (
    <div className="seller-type-page">
      <div className="container">
        <div className="seller-type-header">
          <p className="seller-type-eyebrow">{localize('Seller setup · Step 1 of 3', 'إعداد البائع · الخطوة 1 من 3')}</p>
          <h1>{localize('Choose your selling workspace', 'اختر مساحة عمل البيع')}</h1>
          <p>{localize('Select the primary way you want to sell. Your dashboard will open with the tools that fit this model.', 'اختر الطريقة الأساسية التي تريد البيع بها. ستفتح لوحة التحكم بالأدوات المناسبة لهذا النموذج.')}</p>
        </div>
        <GuideHint step="sell_setup" />
        <div className="seller-type-grid" role="radiogroup" aria-label={localize('Choose a seller type', 'اختر نوع البائع')}>
          {sellerTypes.map(type => {
            const Icon = type.icon;
            const isSelected = selectedType?.id === type.id;
            return (
              <button
                key={type.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => type.available && setSelectedType(type)}
                className={`seller-type-card ${isSelected ? 'selected' : ''} ${type.available ? '' : 'coming-soon'}`}
                disabled={!type.available}
              >
                <span className="seller-type-icon"><Icon aria-hidden="true" /></span>
                <span className="seller-type-copy">
                  <span className="seller-type-title-row"><strong>{type.title}</strong>{isSelected ? <span className="seller-type-badge"><CheckIcon aria-hidden="true" />{localize('Selected', 'تم الاختيار')}</span> : !type.available && <span className="seller-type-badge is-coming">{localize('Under development', 'قيد التطوير')}</span>}</span>
                  <span className="seller-type-description">{type.description}</span>
                  <span className="seller-type-features">{type.features.map((feature) => <span key={feature}><CheckIcon aria-hidden="true" />{feature}</span>)}</span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="seller-type-action">
          <p>{selectedType ? localize(`${selectedType.title} selected`, `تم اختيار ${selectedType.title}`) : localize('Select a workspace to continue', 'اختر مساحة عمل للمتابعة')}</p>
          <button type="button" onClick={handleContinue} className="continue-btn" disabled={!selectedType || loading}>
            {loading ? localize('Saving your workspace...', 'جارٍ حفظ مساحة العمل...') : selectedType ? localize(`Continue as ${selectedType.title}`, `المتابعة كبائع ${selectedType.title}`) : localize('Continue', 'متابعة')} <ArrowRightIcon aria-hidden="true" />
          </button>
        </div>
      </div>
      <style>{`
        .seller-type-page { padding: 4rem 0; min-height: calc(100vh - 80px); background: linear-gradient(180deg, var(--color-brand-soft) 0%, #f9fafb 35%); }
        .seller-type-header { max-width: 700px; text-align: center; margin: 0 auto 2.5rem; }
        .seller-type-eyebrow { margin-bottom: 0.5rem; color: var(--color-brand-ink); font-size: 0.75rem; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }
        .seller-type-header h1 { margin-bottom: 0.75rem; font-size: clamp(1.9rem, 4vw, 2.6rem); letter-spacing: -0.04em; }
        .seller-type-header > p:last-child { color: #4b5563; line-height: 1.6; }
        .seller-type-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1rem; max-width: 1080px; margin: 0 auto; }
        .seller-type-card { display: flex; width: 100%; min-height: 214px; padding: 1.25rem; gap: 1rem; text-align: left; background: white; border: 1px solid #e5e7eb; border-radius: 1rem; color: #111827; cursor: pointer; transition: transform 180ms ease, border-color 180ms ease, box-shadow 180ms ease; box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04); }
        .seller-type-card:hover { transform: translateY(-3px); border-color: var(--color-brand-blue); box-shadow: 0 12px 24px rgba(15, 23, 42, 0.08); }
        .seller-type-card:focus-visible, .continue-btn:focus-visible { outline: 3px solid rgba(99, 184, 243, 0.55); outline-offset: 3px; }
        .seller-type-card.selected { border-color: var(--color-brand-blue); background: var(--color-brand-soft); box-shadow: 0 0 0 3px rgba(99, 184, 243, 0.2); }
        .seller-type-card.coming-soon { cursor: not-allowed; opacity: 0.72; }
        .seller-type-card.coming-soon:hover { transform: none; border-color: #e5e7eb; box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04); }
        .seller-type-icon { flex: 0 0 auto; width: 48px; height: 48px; border-radius: 0.85rem; display: grid; place-items: center; background: var(--color-brand-soft); color: var(--color-brand-ink); }
        .seller-type-icon svg { width: 1.5rem; height: 1.5rem; }
        .seller-type-copy { display: block; min-width: 0; }
        .seller-type-title-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 0.5rem; margin-bottom: 0.5rem; }
        .seller-type-title-row strong { font-size: 1.05rem; }
        .seller-type-description { display: block; min-height: 3.1rem; color: #4b5563; font-size: 0.875rem; line-height: 1.5; }
        .seller-type-features { display: grid; gap: 0.35rem; margin-top: 0.85rem; color: #374151; font-size: 0.8rem; }
        .seller-type-features span { display: inline-flex; align-items: center; gap: 0.4rem; }
        .seller-type-features svg { width: 0.9rem; height: 0.9rem; color: var(--color-brand-ink); }
        .seller-type-badge { display: inline-flex; align-items: center; gap: 0.25rem; padding: 0.22rem 0.45rem; background: var(--color-brand-blue); border-radius: 999px; color: var(--color-brand-ink); font-size: 0.7rem; font-weight: 800; white-space: nowrap; }
        .seller-type-badge.is-coming { color: #475569; background: #e2e8f0; }
        .seller-type-badge svg { width: 0.75rem; height: 0.75rem; }
        .seller-type-action { display: grid; justify-items: center; gap: 0.85rem; margin-top: 2rem; }
        .seller-type-action p { color: #4b5563; font-size: 0.875rem; }
        .continue-btn { display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem; min-height: 48px; min-width: min(100%, 320px); background: #1a1a1a; color: white; padding: 0.875rem 1.25rem; border: none; border-radius: 9999px; font-size: 1rem; font-weight: 700; cursor: pointer; }
        .continue-btn:hover:not(:disabled) { background: #333; }
        .continue-btn svg { width: 1.1rem; height: 1.1rem; }
        .continue-btn:disabled { cursor: not-allowed; opacity: 0.45; }
        @media (max-width: 640px) { .seller-type-page { padding: 2rem 0 2.5rem; } .seller-type-header { text-align: left; margin-bottom: 1.5rem; } .seller-type-grid { grid-template-columns: 1fr; } .seller-type-card { min-height: 0; } .seller-type-description { min-height: 0; } .seller-type-action { position: sticky; bottom: 1rem; padding: 0.75rem; border: 1px solid rgba(229, 231, 235, 0.92); border-radius: 1rem; background: rgba(255,255,255,0.95); box-shadow: 0 10px 24px rgba(15, 23, 42, 0.1); } .seller-type-action p { display: none; } .continue-btn { width: 100%; } }
      `}</style>
    </div>
  );
};

export default SellerTypePage;

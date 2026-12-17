import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBagIcon, AcademicCapIcon, WrenchScrewdriverIcon, ShoppingCartIcon, MagnifyingGlassIcon, ArrowRightIcon } from '@heroicons/react/24/outline';
import { getProducts, getFinditRequests, getServices, getCourses } from '/src/services/api';
import MediaGallery from '../../components/MediaGallery';
import { getImageUrl } from '../../utils/imageUtils';
import MarketplaceImage from '../../components/common/MarketplaceImage';
import ServiceUnavailableState from '../../components/common/ServiceUnavailableState';
import WaveDivider from '../../components/common/WaveDivider';
import { useTranslation } from 'react-i18next';
import { useMidaI18n } from '../../i18n/midaI18n';
import { guideForLanguage } from '../../components/seo/marketplaceGuideCopy';

const ACTIVE_MARKETPLACE_SECTIONS = Object.freeze(['products', 'findit', 'services', 'courses', 'mida']);

const HomePage = () => {
  const { t, i18n = {} } = useTranslation();
  const { mida, nameLanguage } = useMidaI18n();
  const [featuredItems, setFeaturedItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [galleryItem, setGalleryItem] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [productDataAvailable, setProductDataAvailable] = useState(true);
  const [finditDataAvailable, setFinditDataAvailable] = useState(true);
  const [serviceDataAvailable, setServiceDataAvailable] = useState(true);
  const [courseDataAvailable, setCourseDataAvailable] = useState(true);
  const [midaDataAvailable, setMidaDataAvailable] = useState(true);
  const [stats, setStats] = useState({
    productsCount: 0,
    finditRequestsCount: 0,
    servicesCount: 0,
    coursesCount: 0,
    midaCount: 0,
  });
  const selectedLanguage = i18n.resolvedLanguage || i18n.language || 'en';
  const guide = guideForLanguage(selectedLanguage);
  const countLocale = selectedLanguage.startsWith('ar') ? 'ar-MA' : selectedLanguage.startsWith('fr') ? 'fr-MA' : 'en-MA';

  useEffect(() => {
    let isCurrent = true;

    const loadHomeData = async () => {
      setLoading(true);
      const [productsResult, finditResult, serviceResult, coursesResult, midaResult] = await Promise.allSettled([
        getProducts(),
        getFinditRequests({ limit: 1 }),
        getServices({ limit: 1 }),
        getCourses({ limit: 1 }),
        getProducts({ section: 'mida', limit: 1 }),
      ]);

      if (!isCurrent) return;

      const productDataLoaded = productsResult.status === 'fulfilled';
      const finditDataLoaded = finditResult.status === 'fulfilled';
      const serviceDataLoaded = serviceResult.status === 'fulfilled';
      const courseDataLoaded = coursesResult.status === 'fulfilled';
      const midaDataLoaded = midaResult.status === 'fulfilled';
      const products = productDataLoaded ? productsResult.value.data.products || [] : [];
      const productsTotal = productDataLoaded
        ? Number(productsResult.value.data.pagination?.total ?? products.length)
        : 0;
      const finditTotal = finditDataLoaded
        ? Number(finditResult.value.data.pagination?.total || finditResult.value.data.requests?.length || 0)
        : 0;
      const servicesTotal = serviceDataLoaded
        ? Number(serviceResult.value.data.pagination?.total || serviceResult.value.data.services?.length || 0)
        : 0;
      const coursesTotal = courseDataLoaded
        ? Number(coursesResult.value.data.pagination?.total ?? coursesResult.value.data.courses?.length ?? 0)
        : 0;
      const midaTotal = midaDataLoaded ? Number(midaResult.value.data.pagination?.total ?? midaResult.value.data.products?.length ?? 0) : 0;

      setProductDataAvailable(productDataLoaded);
      setFinditDataAvailable(finditDataLoaded);
      setServiceDataAvailable(serviceDataLoaded);
      setCourseDataAvailable(courseDataLoaded);
      setMidaDataAvailable(midaDataLoaded);
      setStats({
        productsCount: productsTotal,
        finditRequestsCount: finditTotal,
        servicesCount: servicesTotal,
        coursesCount: coursesTotal,
        midaCount: midaTotal,
      });

      setFeaturedItems([
        ...products.slice(0, 8).map(item => ({ ...item, type: 'product' })),
      ]);
      setLoading(false);
    };

    void loadHomeData();

    return () => {
      isCurrent = false;
    };
  }, [reloadKey]);

  const retryHomeData = () => setReloadKey((current) => current + 1);
  const hasUnavailableLiveData = !productDataAvailable || !finditDataAvailable || !serviceDataAvailable || !courseDataAvailable || !midaDataAvailable;

  const categories = [
    { name: t('nav.products'), icon: ShoppingBagIcon, path: '/products', color: 'var(--color-brand-blue)', count: stats.productsCount, available: productDataAvailable },
    { name: t('nav.courses'), icon: AcademicCapIcon, path: '/courses', color: 'var(--color-brand-blue)', count: stats.coursesCount, available: courseDataAvailable },
    { name: t('nav.services'), icon: WrenchScrewdriverIcon, path: '/services', color: 'var(--color-brand-blue)', count: stats.servicesCount, available: serviceDataAvailable },
    { name: mida.name, lang: nameLanguage, icon: ShoppingCartIcon, path: '/food-market', color: 'var(--color-brand-blue)', count: stats.midaCount, available: midaDataAvailable },
    { name: t('findit.navigation'), icon: MagnifyingGlassIcon, path: '/findit', color: 'var(--color-brand-blue)', count: stats.finditRequestsCount, countLabel: t('availability.openRequests'), available: finditDataAvailable },
  ];

  const getItemUrl = (item) => {
    switch(item.type) {
      case 'product': return `/product/${item.id}`;
      case 'course': return `/course/${item.id}`;
      case 'service': return `/service/${item.id}`;
      case 'mida': return `/product/${item.id}`;
      default: return '#';
    }
  };

  const getItemImage = (item) => {
    const media = item.media;
    if (media && media.length > 0) {
      const primaryMedia = media.find(m => m.is_primary) || media[0];
      const image = primaryMedia.media_type === 'video' ? media.find(m => m.media_type === 'image') : primaryMedia;
      return image?.media_url ? getImageUrl(image.media_url) : '🎬';
    }
    const icons = {
      product: '📦',
      course: '📚',
      service: '🔧',
      mida: '🍯',
      booking: '📅'
    };
    return icons[item.type] || '🛒';
  };

  const hasMedia = (item) => {
    return item.media && item.media.length > 0;
  };

  return (
    <div className="home-page">
      {/* Hero Section */}
      <section className="hero-section">
        <div className="container">
          <div className="hero-content">
            <h1 className="hero-title">
              <span className="hero-title-leading">{t('home.headlineLead')}</span>{' '}
              <span className="hero-title-accent">{t('home.headlineAccent')}</span>
            </h1>
            <p className="hero-description">
              {t('home.valueStatement')}
            </p>
            <div className="hero-buttons">
              <Link to="/products" className="btn btn-primary btn-large">{t('home.startShopping')}</Link>
              <Link to="/choose-seller-type" className="btn btn-outline btn-large">{t('home.becomeSeller')}</Link>
            </div>
            <Link to="/findit" className="home-findit-link">
              <MagnifyingGlassIcon aria-hidden="true" /> {t('home.tryFindit')}
            </Link>
            <p><a href={guide.path} lang={guide.path.split('/')[1]} className="home-guide-link">
              {guide.path.startsWith('/fr/') ? 'Comment fonctionne rifKANDO ?' : guide.path.startsWith('/ar/') ? 'كيف يعمل ريفكاندو؟' : 'How does rifKANDO work?'}
            </a></p>
          </div>
        </div>
      </section>

      {!loading && hasUnavailableLiveData && (
        <section className="section home-service-status">
          <div className="container"><ServiceUnavailableState compact onRetry={retryHomeData} /></div>
        </section>
      )}

      {/* Categories Section */}
      <section className="section home-categories">
        <div className="container">
          <h2 className="section-title">
            {t('home.explore')} <span>{t('home.categories')}</span>
          </h2>
          <div className="categories-grid">
            {categories.map((cat) => {
              const Icon = cat.icon;
              return (
                <Link key={cat.path} to={cat.path} className="category-card">
                  <div className="category-icon">
                    <Icon className="category-icon-svg" />
                  </div>
                  <h3 className="category-name" lang={cat.lang}>{cat.name}</h3>
                  <p className={`category-count ${cat.underDevelopment ? 'category-count-coming' : ''}`}>
                    {loading || (cat.available && cat.count === 0) ? t('home.exploreSection') : cat.underDevelopment ? t('launch.shortLabel') : cat.available === false || !Number.isFinite(cat.count) ? t('availability.liveData') : `${cat.count.toLocaleString(countLocale)} ${cat.countLabel || (cat.count === 1 ? t('availability.item') : t('availability.items'))}`}
                  </p>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      {/* Featured Section */}
      {(loading || !productDataAvailable || featuredItems.length > 0) && <section className="section bg-gray-50 home-featured">
        <div className="container">
          <div className="featured-header">
            <h2 className="featured-title">{t('home.featured')}</h2>
            <Link to="/products" className="view-all-link">
              {t('home.viewAll')} <ArrowRightIcon className="view-all-icon" />
            </Link>
          </div>
          {loading ? (
            <p className="home-featured-loading" role="status">{t('common.loading')}</p>
          ) : productDataAvailable ? (
            <div className="featured-grid">
              {featuredItems.map(item => {
              const itemImage = getItemImage(item);
              const isImageUrl = typeof itemImage === 'string' && itemImage.startsWith('http');
              const itemHasMedia = hasMedia(item);
              
              return (
                <div key={`${item.type}-${item.id}`} className="card">
                  <div 
                    className="card-image" 
                    onClick={() => itemHasMedia && setGalleryItem(item)}
                    role={itemHasMedia ? 'button' : undefined}
                    tabIndex={itemHasMedia ? 0 : undefined}
                    aria-label={itemHasMedia ? t('products.viewMedia', { title: item.title }) : undefined}
                    onKeyDown={(event) => {
                      if (itemHasMedia && (event.key === 'Enter' || event.key === ' ')) {
                        event.preventDefault();
                        setGalleryItem(item);
                      }
                    }}
                    style={{ cursor: itemHasMedia ? 'pointer' : 'default' }}
                  >
                    {isImageUrl ? (
                      <MarketplaceImage
                        source={itemImage}
                        alt={item.title}
                        loading="lazy"
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      <span style={{ fontSize: '3rem' }}>{itemImage}</span>
                    )}
                  </div>
                  <div className="card-content">
                    <div className="card-type-badge">
                      {t('nav.products')}
                    </div>
                    <h3 className="card-title"><Link to={getItemUrl(item)}><bdi>{item.title}</bdi></Link></h3>
                    <p className="card-seller">
                      <bdi>{item.seller_name || item.provider_name || item.instructor_name || t('products.unknownSeller')}</bdi>
                    </p>
                    <div className="card-price-row">
                      <div>
                        <span className="card-price"><bdi>{Number(item.price).toLocaleString(countLocale)} MAD</bdi></span>
                        {Number(item.old_price) > Number(item.price) && (
                          <span className="card-old-price"><bdi>{Number(item.old_price).toLocaleString(countLocale)} MAD</bdi></span>
                        )}
                      </div>
                      <div className="card-rating">
                        ★ {item.rating || 0}
                      </div>
                    </div>
                    <Link to={getItemUrl(item)} className="btn btn-primary btn-sm btn-block">{t('home.viewListing')}</Link>
                  </div>
                </div>
              );
              })}
            </div>
          ) : <ServiceUnavailableState compact onRetry={retryHomeData} />}
        </div>
      </section>}

      {/* Stats Section */}
      {!loading && <section className="stats-section">
        <div className="container">
          <div className="stats-grid">
            <div className="stat-item">
              <div className="stat-number">{productDataAvailable ? stats.productsCount.toLocaleString(countLocale) : null}</div>
              <div className="stat-label">{productDataAvailable ? t('availability.productsAvailable') : t('availability.liveData')}</div>
            </div>
            <div className="stat-item">
              <div className="stat-number">COD</div>
              <div className="stat-label">{t('availability.paymentAtDelivery')}</div>
            </div>
            <div className="stat-item">
              <div className="stat-number">{finditDataAvailable ? stats.finditRequestsCount.toLocaleString(countLocale) : null}</div>
              <div className="stat-label">{finditDataAvailable ? t('availability.openRequests') : t('availability.liveData')}</div>
            </div>
            <div className="stat-item">
              <div className="stat-number">{ACTIVE_MARKETPLACE_SECTIONS.length}</div>
              <div className="stat-label">{t('availability.activeMarketplaceSections')}</div>
            </div>
          </div>
        </div>
      </section>}

      {/* CTA Section */}
      <section className="cta-section">
        <WaveDivider className="surface-wave-edge surface-wave-edge--cta" />
        <div className="container text-center">
          <h2 className="cta-title">{t('home.ready')}</h2>
          <Link to="/choose-seller-type" className="cta-button">{t('home.becomeSeller')}</Link>
        </div>
      </section>

      {/* ✅ FIXED: gallery modal uses getImageUrl */}
      {galleryItem && (
        <MediaGallery
          media={galleryItem.media.map(m => ({ 
            url: getImageUrl(m.media_url), 
            type: m.media_type 
          }))}
          onClose={() => setGalleryItem(null)}
        />
      )}

      <style>{`
        /* your existing styles – unchanged */
        .home-page { min-height: calc(100vh - 80px); }
        .home-page > .hero-section { position: relative; isolation: isolate; }
        .hero-section { padding: clamp(4rem, 8vw, 6.25rem) 0; }
        .home-page > .hero-section::before { content: ''; position: absolute; z-index: -1; inset: calc(-1 * var(--surface-wave-depth)) 0 0; background: radial-gradient(circle at 18% 18%, rgba(99,184,243,.2), transparent 28rem), linear-gradient(135deg, var(--color-brand-surface) 0%, #ffffff 64%); pointer-events: none; }
        .hero-content { text-align: center; max-width: 800px; margin: 0 auto; }
        .hero-title { font-size: 3rem; font-weight: 800; margin-bottom: 1rem; }
        .brand-wordmark { color: #111827; letter-spacing: -0.055em; white-space: nowrap; }
        .brand-wordmark span { color: var(--color-primary); }
        .brand-wordmark--hero { display: inline-block; }
        @media (min-width: 768px) { .hero-title { font-size: 3.5rem; } }
        .hero-title { color: var(--color-black); letter-spacing: -0.045em; }
        .hero-title-leading { color: var(--color-black); }
        .hero-title-accent { position: relative; display: inline-block; color: var(--color-brand-action); }
        .hero-title-accent::after { content: ''; position: absolute; right: 0; bottom: -0.12em; left: 0; height: 0.12em; border-radius: var(--radius-full); background: var(--color-brand-blue); opacity: 0.85; }
        .hero-description { max-width: 46rem; margin: 0 auto .75rem; font-size: 1.125rem; color: #475569; line-height: 1.7; }
        .home-guide-link { display: inline-flex; align-items: center; min-height: 44px; color: var(--color-brand-action-hover); text-decoration: underline; text-underline-offset: .2em; }
        .hero-buttons { display: flex; gap: 1rem; justify-content: center; }
        .btn-large { padding: 0.875rem 2rem; font-size: 1rem; }
        .categories-grid { display: grid; grid-template-columns: repeat(2,1fr); gap: 1.5rem; }
        @media (min-width:640px){.categories-grid{grid-template-columns:repeat(3,1fr)}}
        @media (min-width:768px){.categories-grid{grid-template-columns:repeat(4,1fr)}}
        @media (min-width:1024px){.categories-grid{grid-template-columns:repeat(5,1fr)}}
        .category-card { background: white; border: 1px solid var(--color-brand-border); padding: 1.5rem; text-align: center; border-radius: 1rem; box-shadow: 0 4px 14px rgba(10,27,53,.06); transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease; text-decoration: none; display: block; }
        .category-card:hover { border-color: var(--color-brand-action); transform: translateY(-4px); box-shadow: 0 14px 28px rgba(10,27,53,.12); }
        .category-icon { width: 64px; height: 64px; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 1rem; }
        .category-icon-svg { width: 32px; height: 32px; color: white; }
        .category-name { font-weight: 600; margin-bottom: 0.25rem; color: #1a1a1a; }
        .category-count { font-size: 0.875rem; color: #6b7280; }
        .category-count-coming { color: #64748b; font-weight: 700; }
        .bg-gray-50 { background-color: #f9fafb; }
        .featured-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 2rem; }
        .featured-title { font-size: 1.75rem; font-weight: 700; }
        .view-all-link { display: flex; align-items: center; gap: 0.5rem; color: var(--color-brand-action-hover); font-weight: 700; text-decoration: none; transition: gap 0.2s; }
        .view-all-link:hover { gap: 0.75rem; }
        .view-all-icon { width: 1rem; height: 1rem; }
        .featured-grid { display: grid; grid-template-columns: repeat(1,1fr); gap: 1.5rem; }
        @media (min-width:640px){.featured-grid{grid-template-columns:repeat(2,1fr)}}
        @media (min-width:1024px){.featured-grid{grid-template-columns:repeat(4,1fr)}}
        .card { background: white; border: 1px solid var(--color-brand-border); border-radius: 1rem; overflow: hidden; transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease; box-shadow: 0 4px 14px rgba(10,27,53,.06); text-decoration: none; display: block; }
        .card:hover { border-color: var(--color-brand-action); transform: translateY(-4px); box-shadow: 0 14px 28px rgba(10,27,53,.12); }
        .card-image { height: 180px; background: #f3f4f6; display: flex; align-items: center; justify-content: center; overflow: hidden; }
        .card-image img { width: 100%; height: 100%; object-fit: cover; }
        .card-type-badge { display: inline-block; padding: 0.25rem 0.5rem; background: var(--color-brand-soft); color: var(--color-brand-action-hover); border-radius: 0.5rem; font-size: 0.7rem; font-weight: 700; margin-bottom: 0.5rem; text-transform: capitalize; }
        .card-content { padding: 1rem; }
        .card-title { font-weight: 600; font-size: 1rem; margin-bottom: 0.25rem; color: #1a1a1a; }
        .card-seller { font-size: 0.7rem; color: #6b7280; margin-bottom: 0.5rem; }
        .card-price-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem; }
        .card-price { font-size: 1.125rem; font-weight: 700; color: #1a1a1a; }
        .card-old-price { font-size: 0.75rem; color: #9ca3af; text-decoration: line-through; margin-left: 0.5rem; }
        .card-rating { font-size: 0.75rem; color: #f59e0b; }
        .btn-sm { padding: 0.5rem 1rem; font-size: 0.75rem; }
        .btn-block { width: 100%; }
        .stats-section { padding: clamp(3rem, 6vw, 4.5rem) 0; background: linear-gradient(135deg, var(--color-brand-ink) 0%, #103861 56%, var(--color-brand-action-hover) 150%); color: white; }
        .stats-grid { display: grid; grid-template-columns: repeat(2,1fr); gap: 2rem; text-align: center; }
        @media (min-width:768px){.stats-grid{grid-template-columns:repeat(4,1fr)}}
        .stat-number { font-size: 2rem; font-weight: bold; margin-bottom: 0.5rem; }
        .stat-label { font-size: 0.875rem; color: #9ca3af; }
        .home-page > .cta-section { position: relative; isolation: isolate; padding: clamp(3rem, 6vw, 4.5rem) 0; text-align: center; }
        .home-page > .cta-section::before { content: ''; position: absolute; z-index: -1; inset: calc(-1 * var(--surface-wave-depth)) 0 0; background: linear-gradient(135deg, var(--color-brand-blue), #9ED8FA); -webkit-mask: var(--surface-wave-top-mask); mask: var(--surface-wave-top-mask); pointer-events: none; }
        .cta-title { font-size: 2rem; font-weight: 700; margin-bottom: 1rem; color: #1a1a1a; }
        .cta-button { background: var(--color-brand-ink); box-shadow: 0 10px 22px rgba(10,27,53,.2); color: white; display: inline-flex; align-items: center; justify-content: center; min-height: 48px; padding: 0.875rem 2rem; font-size: 1rem; font-weight: 700; border: none; border-radius: 2rem; cursor: pointer; transition: transform 0.2s, background-color .2s, box-shadow .2s; }
        .cta-button:hover { background: var(--color-brand-action-active); box-shadow: 0 14px 28px rgba(10,27,53,.26); transform: translateY(-2px); }
        @media (max-width: 480px) {
          .hero-section { padding: 3.5rem 0; }
          .hero-buttons { flex-direction: column; gap: 0.75rem; }
          .hero-buttons .btn { width: 100%; }
          .category-card { padding: 1.25rem 0.75rem; }
          .category-icon { width: 56px; height: 56px; margin-bottom: 0.75rem; }
          .category-icon-svg { width: 28px; height: 28px; }
          .featured-header { align-items: flex-start; gap: 0.75rem; margin-bottom: 1.25rem; }
          .view-all-link { flex: 0 0 auto; padding-top: 0.35rem; }
          .home-page > .cta-section { padding: 3rem 0; }
          .cta-button { display: inline-flex; min-height: 44px; align-items: center; justify-content: center; }
        }
      `}</style>
    </div>
  );
};

export default HomePage;

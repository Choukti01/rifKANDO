import { useLayoutEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { alternates,sectionFor,sectionSchema } from './sectionLocales';
import { useLocation } from 'react-router-dom';
import SeoHead from './SeoHead';
import { getHomepageSchema } from './seoConfig';
import { getStaticSeoPage } from './publicSeoPages';

const privatePrefixes = [
  '/admin', '/cart', '/checkout', '/findit/dashboard', '/login', '/messages',
  '/operations', '/orders', '/payment', '/register', '/search', '/seller', '/settings', '/favorites', '/discover',
];

const RouteSeo = () => {
  const { pathname } = useLocation();
  const path = pathname.replace(/\/+$/, '') || '/';
  const publicPage = getStaticSeoPage(path);
  const isPrivate = path==='/my-rifkando' || privatePrefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
  const homepageSchema = path === '/' ? getHomepageSchema(publicPage.description) : sectionSchema(path,publicPage);
  const {i18n}=useTranslation();
  useLayoutEffect(()=>{
    const route=sectionFor(path);
    // Adopt the static schema so client navigation replaces it instead of leaving stale JSON-LD.
    const schema = document.head.querySelector('script[type="application/ld+json"]:not([id])');
    if (schema && !document.getElementById('rifkando-page-schema')) schema.id='rifkando-page-schema';
    if(route?.metadata && i18n.language!==route.lang) void i18n.changeLanguage(route.lang);
    document.head.querySelectorAll('link[data-section-lang]').forEach(link=>link.remove());
    for(const [hreflang,href] of alternates(path)){
      const link=document.createElement('link');
      Object.assign(link,{rel:'alternate',hreflang,href});
      link.dataset.sectionLang='';
      document.head.appendChild(link);
    }
  },[path,i18n]);

  return <SeoHead
    path={path}
    title={publicPage?.title}
    description={publicPage?.description}
    noIndex={isPrivate}
    jsonLd={homepageSchema}
  />;
};

export default RouteSeo;

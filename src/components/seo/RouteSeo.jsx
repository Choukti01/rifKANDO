import { useLocation } from 'react-router-dom';
import SeoHead from './SeoHead';
import { SEO_ORIGIN } from './seoConfig';
import { getStaticSeoPage } from './publicSeoPages';

const privatePrefixes = [
  '/admin', '/cart', '/checkout', '/findit/dashboard', '/login', '/messages',
  '/operations', '/orders', '/payment', '/register', '/search', '/seller', '/settings', '/favorites',
];

const RouteSeo = () => {
  const { pathname } = useLocation();
  const path = pathname.replace(/\/+$/, '') || '/';
  const publicPage = getStaticSeoPage(path);
  const isPrivate = privatePrefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
  const homepageSchema = path === '/' ? [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'rifKANDO',
      url: SEO_ORIGIN,
      logo: `${SEO_ORIGIN}/rifkando-app-icon-512.png`,
      description: publicPage.description,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'rifKANDO',
      url: SEO_ORIGIN,
    },
  ] : undefined;

  return <SeoHead
    path={path}
    title={publicPage?.title}
    description={publicPage?.description}
    noIndex={isPrivate}
    jsonLd={homepageSchema}
  />;
};

export default RouteSeo;

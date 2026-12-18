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
  const isPrivate = privatePrefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
  const homepageSchema = path === '/' ? getHomepageSchema(publicPage.description) : undefined;

  return <SeoHead
    path={path}
    title={publicPage?.title}
    description={publicPage?.description}
    noIndex={isPrivate}
    jsonLd={homepageSchema}
  />;
};

export default RouteSeo;

import { sectionRoutes } from './sectionLocales.js';
// Shared by the Cloudflare document shell and React route metadata.
const publicSeoPages = {
  '/': {
    title: 'rifKANDO | Moroccan Marketplace for Buying and Selling',
    heading: 'rifKANDO, a marketplace built in Morocco',
    description: 'Buy and sell products in Morocco, discover local food and services, learn with courses, or use FINDit to ask sellers for something you cannot find.',
  },
  '/products': {
    title: 'Products in Morocco | New, Used as New and Joutiya | rifKANDO',
    heading: 'Buy and sell products in Morocco',
    label: 'Products',
    description: 'Browse new products, used-as-new finds, and Joutiya listings in Morocco. Compare sellers and pay by cash on delivery.',
  },
  '/findit': {
    title: 'FINDit | Ask Sellers to Find What You Need in Morocco | rifKANDO',
    heading: 'Find hard-to-find products in Morocco with FINDit',
    label: 'FINDit',
    description: 'Cannot find what you need in the catalog? Describe it once on FINDit and sellers can send matching offers privately.',
  },
  '/services': {
    title: 'Professional Services in Morocco | rifKANDO',
    heading: 'Find professional services in Morocco',
    label: 'Services',
    description: 'Explore professional service offers, portfolios, packages, and completed-client reviews on rifKANDO.',
  },
  '/courses': {
    title: 'Online Courses from Moroccan Instructors | rifKANDO',
    heading: 'Explore online courses on rifKANDO',
    label: 'Courses',
    description: 'Discover online courses and instructors on rifKANDO. Compare course outlines, levels, and prices before you enroll.',
  },
  '/food-market': {
    title: 'Local Food Market in Morocco | rifKANDO',
    heading: 'Discover local food in Morocco',
    label: 'Food Market',
    description: 'Explore local ingredients, honey, oils, and food from restaurants and producers in Morocco on the rifKANDO Food Market.',
  },
  '/seller-guidelines': { title: 'Seller Guidelines | rifKANDO', description: 'Learn rifKANDO seller standards, product rules, COD fulfilment expectations, and marketplace fees.' },
  '/pricing': { title: 'Seller Fees and Pricing | rifKANDO', description: 'Understand rifKANDO marketplace fees for sellers.' },
  '/help': { title: 'Help Center | rifKANDO', description: 'Find answers about buying, selling, COD delivery, and FINDit on rifKANDO.' },
  '/trust': { title: 'Trust Center | rifKANDO', description: 'Understand rifKANDO seller reputation, delivered-order reviews, payments, and how to report a concern.' },
  '/contact': { title: 'Contact rifKANDO Support', description: 'Contact rifKANDO for marketplace, seller, buyer, or COD support.' },
  '/terms': { title: 'Terms of Service | rifKANDO', description: 'Read the rifKANDO terms of service for buyers, sellers, and marketplace use.' },
  '/privacy': { title: 'Privacy Policy | rifKANDO', description: 'Read how rifKANDO handles privacy, account information, and marketplace data.' },
};

for (const route of sectionRoutes) {
  if (route.metadata) publicSeoPages[route.path] = route.metadata;
}
export const publicSeoPaths = Object.keys(publicSeoPages);
export const getStaticSeoPage = (path) => Object.hasOwn(publicSeoPages, path) ? publicSeoPages[path] : undefined;

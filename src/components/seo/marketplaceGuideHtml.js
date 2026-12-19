import {electronics,rifPath} from './discoveryHtml.js';
import { localPath } from './sectionLocales.js';
import { marketplaceGuides } from './marketplaceGuideCopy.js';
import { SEO_ORIGIN } from './seoConfig.js';

const destinations = ['/products', '/food-market', '/services', '/courses', '/findit'];
const helpPaths = ['/seller-guidelines', '/pricing', '/help'];
const variants = Object.entries(marketplaceGuides);
export const marketplaceGuidePaths = variants.map(([, guide]) => guide.path);
const escape = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const marketplaceGuideLanguageLinks = () => variants.map(([lang, guide]) =>
  `<a href="${guide.path}" lang="${lang}" hreflang="${lang}">${escape(guide.language)}</a>`).join(' ');

export function getMarketplaceGuideHtml(path) {
  const match = variants.find(([, guide]) => guide.path === path);
  if (!match) return null;
  const [lang, guide] = match;
  const canonical = `${SEO_ORIGIN}${guide.path}`;
  const alternates = [...variants, ['x-default', marketplaceGuides.en]].map(([code, item]) =>
    `<link rel="alternate" hreflang="${code}" href="${SEO_ORIGIN}${item.path}">`).join('');
  const sections = guide.sections.map(([title, body, link], index) =>
    `<article><h3>${escape(title)}</h3><p>${escape(body)}</p><a href="${localPath(destinations[index],lang)}">${escape(link)}</a></article>`).join('');
  const help = guide.help.map((label, index) => `<a href="${helpPaths[index]}">${escape(label)}</a>`).join(' ');
  const [category,title]=electronics[lang];

  return `<!doctype html>
<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(guide.title)}</title><meta name="description" content="${escape(guide.description)}">
<link rel="canonical" href="${canonical}">${alternates}
<meta property="og:type" content="website"><meta property="og:title" content="${escape(guide.title)}">
<meta property="og:description" content="${escape(guide.description)}"><meta property="og:url" content="${canonical}">
<meta property="og:image" content="${SEO_ORIGIN}/rifkando-app-icon-512.png"><link rel="icon" href="/rifkando-app-icon-192.png">
<link rel="stylesheet" href="/marketplace-guide.css">
</head>
<body>
<header class="wrap top"><a class="brand" href="/"><img width="36" height="36" src="/rifkando-app-icon-192.png" alt="">rifKANDO</a><nav aria-label="${escape(guide.languageLabel)}">${marketplaceGuideLanguageLinks()}</nav></header>
<main class="wrap">
  <div class="hero"><h1>${escape(guide.heading)}</h1><p>${escape(guide.origin)}</p><p>${escape(guide.intro)}</p></div>
  <section><h2>${escape(guide.sectionsHeading)}</h2><div class="grid">${sections}</div></section>
  <section class="seller"><h2>${escape(guide.sellerHeading)}</h2><p>${escape(guide.sellerBody)}</p><a href="/choose-seller-type">${escape(guide.sellerLink)}</a></section>
</main>
<footer class="wrap"><a href="${category}">${escape(title)}</a><a lang="rif" href="${rifPath}">Tarifact</a>${help}</footer>
</body></html>`;
}

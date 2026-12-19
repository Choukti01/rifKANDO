import { SEO_ORIGIN as origin } from './seoConfig.js';
import { marketplaceGuides } from './marketplaceGuideCopy.js';
import { localPath } from './sectionLocales.js';
import { tarifit as rif } from '../../i18n/tarifit.js';

export const electronics = {
  en:['/en/electronics','Electronics in Morocco','Compare prices in dirhams. For a phone, check SIM compatibility and battery health. For a laptop, ask about memory, storage and the charger.','In stock','View listing','Browse products'],
  fr:['/fr/electronique','Électronique au Maroc','Comparez les prix en dirhams. Pour un téléphone, vérifiez la compatibilité de la carte SIM et l’état de la batterie. Pour un ordinateur, renseignez-vous sur la mémoire, le stockage et le chargeur.','En stock','Voir l’annonce','Tous les produits'],
  ar:['/ar/electronics','إلكترونيات في المغرب','قارن الأسعار بالدرهم. عند شراء هاتف، تحقّق من توافق شريحة الاتصال وحالة البطارية. وللحاسوب المحمول، اسأل عن الذاكرة ومساحة التخزين والشاحن.','متوفر الآن','عرض الإعلان','تصفّح المنتجات'],
  nl:['/nl/elektronica','Elektronica in Marokko','Vergelijk prijzen in Marokkaanse dirham. Controleer bij een telefoon het type simkaart en de batterijconditie. Vraag bij een laptop naar het werkgeheugen, de opslag en de oplader.','Op voorraad','Bekijk advertentie','Alle producten'],
  de:['/de/elektronik','Elektronik in Marokko','Vergleiche die Preise in marokkanischen Dirham. Prüfe bei Smartphones den SIM-Kartentyp und den Akkuzustand. Frage bei Laptops nach Arbeitsspeicher, Speicherplatz und Netzteil.','Auf Lager','Angebot ansehen','Alle Produkte'],
  es:['/es/electronica','Electrónica en Marruecos','Compara precios en dírhams. Si buscas un móvil, comprueba el tipo de SIM y el estado de la batería. Para un portátil, pregunta por la memoria, el almacenamiento y el cargador.','En stock','Ver anuncio','Todos los productos']
};
export const rifPath='/rif/asuq';
export const categoryLanguage=path=>Object.keys(electronics).find(lang=>electronics[lang][0]===path);
export const eligible=item=>item?.category==='electronics' && (!item.marketplace_section||item.marketplace_section==='products') &&
  (!item.status||item.status==='published') && Number(item.stock)>0 && /^[1-9]\d*$/.test(String(item.id)) &&
  typeof item.title==='string' && item.title.trim().length>0 && Number.isFinite(Number(item.price)) && Number(item.price)>0;
export const threshold=3;
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function page(lang,path,title,description,content,alternate=''){
  const url=origin+path;
  return `<!doctype html><html lang="${lang}" dir="${lang==='ar'?'rtl':'ltr'}"><head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${esc(title)} | rifKANDO</title><meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${url}">${alternate}
  <meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${url}">
  <link rel="stylesheet" href="/marketplace-guide.css"></head><body>
  <header class="wrap top"><a class="brand" href="/"><img src="/rifkando-app-icon-192.png" width="36" height="36" alt="">rifKANDO</a></header>
  <main class="wrap"><div class="hero"><h1>${esc(title)}</h1><p>${esc(description)}</p></div>${content}</main></body></html>`;
}
export function rifPage(){
  const links=[['products',rif.nav.products],['courses',rif.nav.courses],['services',rif.nav.services],['food-market',rif.nav.mida],['findit','Afit']];
  return page('rif',rifPath,rif.home.headline,rif.home.valueStatement,
    `<section><h2>${rif.home.explore} ${rif.home.categories}</h2><div class="grid">${links.map(([slug,label])=>
      `<article><h3>${label}</h3><a href="/${slug}?lang=rif">${rif.home.exploreSection}</a></article>`).join('')}</div></section>
    <section class="seller"><h2>${rif.home.ready}</h2><a href="/choose-seller-type?lang=rif">${rif.home.join}</a></section>`);
}
export function categoryPage(lang,items){
  const [path,title,description,stock,view,browse]=electronics[lang];
  const variants=Object.entries(electronics);
  const alternate=[...variants,['x-default',electronics.en]].map(([code,[slug]])=>
    `<link rel="alternate" hreflang="${code}" href="${origin+slug}">`).join('');
  const money=new Intl.NumberFormat(lang,{style:'currency',currency:'MAD'});
  const cards=items.map(p=>`<article><h3 dir="auto">${esc(p.title)}</h3><p>${money.format(Number(p.price))}</p><a href="/product/${p.id}">${view}</a></article>`).join('');
  const nav=variants.map(([code,[slug]])=>`<a lang="${code}" href="${slug}">${marketplaceGuides[code].language}</a>`).join(' ');
  return page(lang,path,title,description,`<section><nav>${nav}</nav></section><section><h2>${stock}</h2><div class="grid">${cards}</div></section>
    <footer><a href="${localPath('/products',lang)}">${browse}</a><a href="${marketplaceGuides[lang].path}">${marketplaceGuides[lang].heading}</a></footer>`,alternate);
}

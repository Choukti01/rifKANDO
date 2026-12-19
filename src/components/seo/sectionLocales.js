import { SEO_ORIGIN } from './seoConfig.js';

const sections = [
  ['/products',
    ['produits','Produits','Produits neufs et d’occasion au Maroc','Comparez les articles neufs, les occasions comme neuves et les trouvailles de la Joutiya. Consultez les vendeurs et les modalités de paiement à la livraison.'],
    ['products','المنتجات','شراء وبيع المنتجات الجديدة والمستعملة في المغرب','تصفّح المنتجات الجديدة والمستعملة كالجديدة وعروض الجوطية. قارن الأسعار وتعرّف على البائعين وشروط الدفع عند الاستلام.']],
  ['/services',
    ['services','Services','Trouver un professionnel au Maroc','Consultez les portfolios, comparez les prestations et les tarifs, puis envoyez votre demande au professionnel qui correspond à votre projet.'],
    ['services','الخدمات','ابحث عن مقدّمي خدمات في المغرب','اطّلع على نماذج الأعمال وقارن باقات الخدمات والأسعار، ثم أرسل تفاصيل مشروعك إلى مقدّم الخدمة المناسب.']],
  ['/courses',
    ['formations','Formations','Formations en ligne au Maroc','Découvrez les cours des formateurs marocains. Comparez les programmes, les niveaux et les prix, et consultez les leçons en accès libre avant de vous inscrire.'],
    ['courses','الدورات','دورات تعليمية عبر الإنترنت في المغرب','اكتشف دورات يقدّمها مدرّسون مغاربة. قارن محتوى الدورات ومستوياتها وأسعارها واطّلع على الدروس المجانية المتاحة قبل التسجيل.']],
  ['/food-market',
    ['marche-alimentaire','Marché alimentaire','Produits du terroir et plats locaux au Maroc','Découvrez les offres des producteurs et restaurants au Maroc : miel, huile d’olive, fruits, légumes et plats préparés. Vérifiez les possibilités de livraison dans votre ville.'],
    ['food-market','المأكولات','منتجات محلية وأطباق من مطاعم المغرب','تعرّف على عروض المنتجين والمطاعم، من العسل وزيت الزيتون والخضر والفواكه إلى الأطباق الجاهزة. تحقّق من إمكانية التوصيل إلى مدينتك.']],
  ['/findit',
    ['trouver','Trouver','Où trouver un produit au Maroc ?','Un article manque au catalogue ? Décrivez votre recherche sur FINDit, précisez la ville et comparez en privé les offres des vendeurs.'],
    ['findit','جدها','أين تجد ما تبحث عنه في المغرب؟','لم تجد المنتج في السوق؟ صِف ما تحتاجه في «جدها» وحدّد مدينة التوصيل، ثم قارن عروض البائعين على انفراد.']]
];

export const sectionRoutes = sections.flatMap(([base, fr, ar]) => {
  const paths = {en:base,fr:'/fr/'+fr[0],ar:'/ar/'+ar[0]};
  return Object.entries(paths).map(([lang,path]) => {
    const [,label,heading,description] = (lang==='fr'?fr:lang==='ar'?ar:[]);
    return {base,lang,path,paths,metadata:label?{label,heading,description,title:heading+' | rifKANDO'}:null};
  });
});
export const sectionFor = path => sectionRoutes.find(route=>route.path===path);
export const localPath = (path,lang) => {
  const route=sectionFor(path);
  return route?.paths[lang] || route?.base || path;
};
export function alternates(path) {
  const route=sectionFor(path);
  return route ? Object.entries({...route.paths,'x-default':route.base}).map(([code,url])=>[code,SEO_ORIGIN+url]) : [];
}
export function sectionSchema(path,meta) {
  const route=sectionFor(path);
  return route ? [{'@context':'https://schema.org','@type':'CollectionPage',inLanguage:route.lang,
    name:meta.heading,description:meta.description,url:SEO_ORIGIN+path,
    isPartOf:{'@type':'WebSite',name:'rifKANDO',url:SEO_ORIGIN+'/'}}] : undefined;
}

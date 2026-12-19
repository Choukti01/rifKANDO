const labels = {
  en: {
    title:'Smart alerts', lead:'Choose what appears in your bell. Up to eight discovery alerts a day. Order and payment updates stay on.',
    price:'Price drops on favorites',stock:'Favorites back in stock',findit:'FINDit matches for my requests and listings',
    muteFollow:'New listings from sellers I follow',muteSearch:'Matches for my saved searches',
    follow:'Follow seller',unfollow:'Unfollow',save:'Save alert',saved:'Remove alert',remove:'Remove',
    searches:'Marketplace searches',following:'Following',empty:'Nothing saved yet.',products:'Manage product searches in Products',
    failed:'Could not update alerts. Please retry.',retry:'Retry',limit:'Limit reached. Remove an alert first.',
    paused:'Alerts paused', updated:'Alert settings updated', notices:['Price dropped','Back in stock','New listing from a seller you follow','New search match','A listing may match your FINDit request','A buyer may need your product']
  },
  fr: {
    title:'Alertes personnalisées',lead:'Choisissez vos notifications dans la cloche. Huit alertes de découverte par jour maximum. Les notifications de commande et de paiement restent actives.',
    price:'Baisses de prix de mes favoris',stock:'Retour en stock de mes favoris',findit:'Correspondances FINDit pour mes demandes et annonces',
    muteFollow:'Nouvelles annonces des vendeurs suivis',muteSearch:'Résultats de mes recherches enregistrées',
    follow:'Suivre ce vendeur',unfollow:'Ne plus suivre',save:'Créer une alerte',saved:'Supprimer l’alerte',remove:'Supprimer',
    searches:'Recherches sur la marketplace',following:'Vendeurs suivis',empty:'Aucun élément enregistré.',products:'Gérer les recherches de produits dans Produits',
    failed:'Impossible de mettre à jour les alertes. Réessayez.',retry:'Réessayer',limit:'Limite atteinte. Supprimez une alerte.',
    paused:'Alertes en pause',updated:'Préférences mises à jour',notices:['Baisse de prix','De retour en stock','Nouvelle annonce d’un vendeur suivi','Nouveau résultat pour votre recherche','Une annonce pourrait répondre à votre demande FINDit','Un acheteur pourrait avoir besoin de votre produit']
  },
  ar: {
    title:'التنبيهات الذكية',lead:'اختر ما يظهر في جرس الإشعارات. ثمانية تنبيهات اكتشاف يوميًا كحد أقصى. تبقى إشعارات الطلبات والدفع مفعّلة.',
    price:'انخفاض أسعار المفضلة',stock:'عودة المفضلة إلى المخزون',findit:'مطابقات جدها لطلباتي وإعلاناتي',
    muteFollow:'إعلانات جديدة للبائعين الذين أتابعهم',muteSearch:'نتائج جديدة لعمليات البحث المحفوظة',
    follow:'متابعة البائع',unfollow:'إلغاء المتابعة',save:'حفظ تنبيه',saved:'حذف التنبيه',remove:'حذف',
    searches:'عمليات البحث في السوق',following:'البائعون الذين أتابعهم',empty:'لا توجد عناصر محفوظة بعد.',products:'إدارة عمليات البحث عن المنتجات في قسم المنتجات',
    failed:'تعذر تحديث التنبيهات. حاول مجددًا.',retry:'إعادة المحاولة',limit:'بلغت الحد الأقصى. احذف تنبيهًا أولًا.',
    paused:'التنبيهات متوقفة مؤقتًا',updated:'تم تحديث إعدادات التنبيهات',notices:['انخفض السعر','متوفر من جديد','إعلان جديد من بائع تتابعه','نتيجة جديدة لبحثك','إعلان قد يناسب طلبك في جدها','قد يحتاج مشترٍ إلى منتجك']
  }
};
export const alertCopy = lang => labels[lang?.split('-')[0]] || labels.en;
export function noticeTitle(item,lang) {
  const index = ['smart.price','smart.stock','smart.follow','smart.search','smart.buyer','smart.seller'].indexOf(item.kind);
  return alertCopy(lang).notices[index] || item.title;
}

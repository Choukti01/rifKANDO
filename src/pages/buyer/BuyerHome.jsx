import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {ShoppingBagIcon,AcademicCapIcon,BriefcaseIcon,MagnifyingGlassIcon,HeartIcon,BellIcon,ChatBubbleLeftRightIcon} from '@heroicons/react/24/outline';
import useAuth from '../../hooks/useAuth';
import api from '../../services/api';
import './BuyerHome.css';

const copy={
 en:['My rifKANDO','Welcome back','Orders','Products & Food Market','My learning','My services','FINDit','Favorites','Alerts','Messages','Next steps','Review submitted work','Compare offers','Read unread messages','Continue learning','Recent activity','No recent activity yet.','Explore courses','Could not load your activity.','Retry','Previous','Next','Browse products','Open course'],
 fr:['Mon espace rifKANDO','Bonjour','Commandes','Produits et marché alimentaire','Mes formations','Mes services','Trouver','Favoris','Alertes','Messages','À faire','Examiner le travail livré','Comparer les offres','Lire les messages non lus','Reprendre ma formation','Activité récente','Aucune activité récente.','Explorer les formations','Impossible de charger votre activité.','Réessayer','Précédent','Suivant','Voir les produits','Ouvrir la formation'],
 ar:['مساحتي في rifKANDO','أهلاً بعودتك','طلباتي','المنتجات والمأكولات','دوراتي','خدماتي','جدها','المفضلة','التنبيهات','الرسائل','الخطوات التالية','مراجعة الأعمال المستلمة','مقارنة العروض','قراءة الرسائل الجديدة','متابعة التعلم','النشاط الأخير','لا يوجد نشاط حديث بعد.','استكشاف الدورات','تعذّر تحميل نشاطك.','إعادة المحاولة','السابق','التالي','تصفّح المنتجات','فتح الدورة']
};

export default function BuyerHome(){
 const {user}=useAuth();
 return user?.id?<Overview key={user.id} name={user.name}/>:null;
}

function Overview({name}){
 const {i18n,t}=useTranslation();
 const lang=i18n.language.split('-')[0];
 const c=copy[lang]||copy.en;
 const [page,setPage]=useState(1);
 const [retry,refresh]=useState(0);
 const [data,setData]=useState(null);
 useEffect(()=>{
   const controller=new AbortController();
   const {signal}=controller;
   setData(null);
   api.get('/buyer/overview',{params:{page},signal}).then(r=>{
     if(!signal.aborted) setData(r.data?.counts?r.data:false);
   }).catch(()=>{if(!signal.aborted)setData(false);});
   return ()=>controller.abort();
 },[page,retry]);
 const n=data?.counts||{};
 const courses=data?.library||[];
 const cards=[
   ['orders',c[2],'/orders',ShoppingBagIcon,n.orders],
   ['learning',c[4],'#learning',AcademicCapIcon],
   ['services',c[5],'/service-requests',BriefcaseIcon],
   ['findit',lang==='rif'?'Afit':c[6],'/findit/dashboard',MagnifyingGlassIcon],
   ['favorites',c[7],'/favorites',HeartIcon,n.saved],
   ['alerts',c[8],'/alerts',BellIcon],
   ['messages',c[9],'/messages',ChatBubbleLeftRightIcon,n.unread]
 ].filter(([key])=>key==='learning'?data?.courses:key!=='services'||data?.services!==false);
 const actions=[[n.reviews,c[11],'/service-requests'],[n.offers,c[12],'/findit/dashboard'],[n.unread,c[13],'/messages']].filter(([count])=>count>0);
 return <div className="rk-hub" dir={lang==='ar'?'rtl':'ltr'}>
   <header><span>{c[0]}</span><h1>{c[1]} <bdi>{name?.trim().split(/\s+/)[0]}</bdi></h1>
   <Link to="/products">{c[22]} {lang==='ar'?'←':'→'}</Link></header>
   {data===null && <p role="status">{t('common.loading')}</p>}
   {data===false && <p role="alert">{c[18]} <button onClick={()=>refresh(x=>x+1)}>{c[19]}</button></p>}
   {actions.length>0 && <section><h2>{c[10]}</h2><div className="hub-actions">{actions.map(([count,label,to])=><Link key={to} to={to}>{label} · {count}</Link>)}</div></section>}
   <nav aria-label={c[0]}>{cards.map(([key,label,to,Icon,count])=>{
     const body=<><Icon aria-hidden="true"/><strong>{label}</strong>{count>0&&<b>{count}</b>}{key==='orders'&&<small>{c[3]}</small>}</>;
     return key==='learning'?<a key={key} href={to}>{body}</a>:<Link key={key} to={to}>{body}</Link>;
   })}</nav>
   {data?.courses && <section id="learning"><h2>{c[4]}</h2>
     {!courses.length && <Link to="/courses">{c[17]}</Link>}
     {courses.map(course=>{
       const progress=Math.min(100,Math.max(0,Number(course.progress)||0));
       return <Link className="hub-row" key={course.id} to={'/course/'+course.id}>
         <strong dir="auto">{course.title}</strong><span>{progress>0&&progress<100?c[14]:c[23]} · {progress}%</span>
         <progress aria-label={course.title} value={progress} max="100"/>
       </Link>;
     })}
     {page>1&&<button onClick={()=>setPage(page-1)}>{c[20]}</button>}
     {data.more&&<button onClick={()=>setPage(page+1)}>{c[21]}</button>}
   </section>}
   {data&&<section><h2>{c[15]}</h2>
     {!data.activity.length&&<p>{c[16]}</p>}
     {data.activity.map(({kind,id,created_at})=>{
       const card=cards.find(([k])=>k===kind);
       return card&&<Link className="hub-row" key={kind+id} to={kind==='orders'?'/orders/'+id:card[2]}>
         <strong>{card[1]} <bdi>#{id}</bdi></strong><time>{new Date(created_at).toLocaleDateString(lang==='rif'?'en':lang)}</time>
       </Link>;
     })}
   </section>}
 </div>;
}

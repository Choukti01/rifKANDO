import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import MarketplaceImage from '../../components/common/MarketplaceImage';
import { getDiscoveryLocale } from '../../i18n/discovery';
import api from '../../services/api';
import './smartSearch.css';

export const sections = ['products','mida','services','courses','findit'];
const words = {
  en: ['Search rifKANDO','All sections','Min MAD','Max MAD','Recent searches','Clear','Buyer budget','Open budget','Maximum must be at least the minimum.','Use up to 12 words.','Listing or provider city · prices include buyer budgets','No suggestions. Press Enter to search.'],
  fr: ['Rechercher sur rifKANDO','Toutes les rubriques','Min. MAD','Max. MAD','Recherches récentes','Effacer','Budget de l’acheteur','Budget ouvert','Le maximum doit être supérieur ou égal au minimum.','Utilisez 12 mots au maximum.','Ville de l’annonce ou du prestataire · budgets des acheteurs inclus','Aucune suggestion. Appuyez sur Entrée pour rechercher.'],
  ar: ['ابحث في ريفكاندو','كل الأقسام','الأدنى بالدرهم','الأقصى بالدرهم','عمليات البحث الأخيرة','مسح','ميزانية المشتري','ميزانية مفتوحة','يجب ألا يقل الحد الأقصى عن الحد الأدنى.','استخدم 12 كلمة كحد أقصى.','مدينة الإعلان أو مقدّم الخدمة · تشمل الأسعار ميزانيات المشترين','لا توجد اقتراحات. اضغط على زر الإدخال للبحث.']
};

export function useSearchText() {
  const { i18n } = useTranslation();
  const language = i18n?.language?.split('-')[0];
  const { locale,copy } = getDiscoveryLocale(language);
  const names = language === 'rif' ? ['Afaris','Suq n Wammar','Tiwuriwin','Tiɣriwin','Afit'] : copy.names;
  const [placeholder,all,min,max,recent,clear,budget,openBudget,range,terms,hint,empty] = words[locale];
  return { placeholder:language === 'rif' ? 'Nadi rifKANDO' : placeholder,all,min,max,recent,clear,budget,openBudget,range,terms,hint,empty,
    label:section=>names[sections.indexOf(section)] };
}
export function target(item) {
  if (item.section === 'findit') return '/findit?' + new URLSearchParams({ search:item.title.slice(0,120) });
  const path = { courses:'course', services:'service' }[item.section] || 'product';
  return '/' + path + '/' + item.id;
}
export async function searchMarketplace(params, signal) {
  const { data, headers } = await api.get('/marketplace-search', { params, signal, _skipSessionRefresh:true });
  const total = data?.pagination?.total;
  if (headers?.['x-rifkando-catalog-source'] || data?.success !== true || !Array.isArray(data.items)
    || !Number.isSafeInteger(total) || total < data.items.length || !Number.isSafeInteger(data.pagination.totalPages)
    || !data.items.every(row=>row && sections.includes(row.section) && Number.isSafeInteger(+row.id) && +row.id>0 &&
      typeof row.title === 'string' && row.title.trim() && (Number.isFinite(row.price) || (row.section==='findit' && row.price===null)))) {
    throw new Error('Invalid marketplace search response');
  }
  return data;
}

const historyKey = 'rifkando.search.tab.v1';
function recentQueries() {
  try {
    const values = JSON.parse(sessionStorage.getItem(historyKey));
    return Array.isArray(values) ? values.filter(v=>typeof v==='string' && v.length<=120).slice(0,5) : [];
  } catch { return []; }
}
export default function SmartSearch({ initial='', className='', onSearch, onDone, filters, inputRef }) {
  const { t } = useTranslation();
  const copy = useSearchText();
  const navigate = useNavigate();
  const id = useId();
  const list = useRef(null);
  const [value,setValue] = useState(initial);
  const [open,setOpen] = useState(false);
  const [index,setIndex] = useState(-1);
  const [history,setHistory] = useState([]);
  const [results,setResults] = useState(null);
  const query = value.trim();
  const ready = query.length>=2;
  const key = JSON.stringify({ ...filters, search:query, limit:6 });
  const options = !query ? history.map(title=>({title})) : results?.key===key ? results.items : [];
  function close() { setOpen(false); setIndex(-1); }
  useEffect(()=>{
    if (!open || !ready) return;
    const controller = new AbortController();
    const timer = setTimeout(async ()=>{
      try {
        const data = await searchMarketplace(JSON.parse(key),controller.signal);
        if (!controller.signal.aborted) setResults({ key, items:data.items });
      } catch { if (!controller.signal.aborted) setResults(null); }
    },300);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[key,open,ready]);
  useEffect(()=>{ if (index>=0) list.current?.children[index]?.scrollIntoView?.({block:'nearest'}); },[index]);
  function submit(item) {
    const text = item?.section ? query : item?.title || query;
    if (!text) return;
    try { sessionStorage.setItem(historyKey, JSON.stringify([text,...recentQueries().filter(v=>v!==text)].slice(0,5))); } catch { /* Storage is optional. */ }
    close();
    if (item?.section) navigate(target(item));
    else if (onSearch) { setValue(text); onSearch(text); }
    else navigate('/search?' + new URLSearchParams({q:text}));
    if (!onSearch) setValue('');
    onDone?.();
  }
  const visible = open && options.length>0;
  return <form className={'rk-search '+className} role="search" onSubmit={e=>{e.preventDefault();submit(options[index]);}}
    onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))close();}}>
    <input ref={inputRef} type="search" dir="auto" name="q" role="combobox" autoComplete="off" maxLength={120}
      aria-label={copy.placeholder} placeholder={copy.placeholder} aria-autocomplete="list"
      aria-expanded={visible} aria-controls={visible?id:undefined}
      aria-activedescendant={visible && options[index]?id+'-'+index:undefined}
      value={value} onFocus={()=>{
        if (!onSearch && !navigator.connection?.saveData) void import('./SearchPage').catch(()=>{});
        setHistory(recentQueries());
        setOpen(true);
      }}
      onChange={e=>{setValue(e.target.value);setOpen(true);setIndex(-1);}}
      onKeyDown={e=>{
        if (e.nativeEvent.isComposing) return;
        if (e.key==='Escape') {e.preventDefault();close();}
        if (['ArrowDown','ArrowUp'].includes(e.key) && options.length) {
          e.preventDefault();setOpen(true);
          setIndex(e.key==='ArrowDown'?(index+1)%options.length:index<=0?options.length-1:index-1);
        }
      }}/>
    <button className="rk-go" type="submit" aria-label={t('products.search')}><MagnifyingGlassIcon aria-hidden="true"/></button>
    {visible && <div className="rk-popup">
      {!query && <div className="rk-history">{copy.recent}<button type="button" onClick={()=>{
        try {sessionStorage.removeItem(historyKey);} catch { /* optional */ }
        setHistory([]);close();
      }}>{copy.clear}</button></div>}
      <div role="listbox" id={id} ref={list} aria-label={copy.placeholder}>
        {options.map((item,i)=><div id={id+'-'+i} key={i} role="option" aria-selected={i===index}
          onMouseDown={e=>e.preventDefault()} onClick={()=>submit(item)}>
          {item.image && <MarketplaceImage source={item.image} alt="" loading="lazy"/>}
          <div><bdi>{item.title}</bdi>{item.section && <small>{copy.label(item.section)}</small>}</div>
        </div>)}
      </div>
    </div>}
    <span role="status" className="rk-sr">{open && ready && results?.key===key && !options.length ? copy.empty : ''}</span>
  </form>;
}

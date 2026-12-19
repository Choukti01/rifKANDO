import { useEffect, useState, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import MarketplaceImage from '../../components/common/MarketplaceImage';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import ServiceUnavailableState from '../../components/common/ServiceUnavailableState';
import { AlertButton } from '../../components/notifications/Alerts';
import SearchNoMatch from '../../components/common/SearchNoMatch';
import SmartSearch, { searchMarketplace, sections, target, useSearchText } from './SmartSearch';

const sorts = { relevance:'relevance', newest:'newest', price_asc:'low', price_desc:'high', rating:'rating' };

export default function SearchPage() {
  const [params,setParams] = useSearchParams();
  const { t,i18n } = useTranslation();
  const copy = useSearchText();
  const query = (params.get('q') || '').trim().slice(0,120);
  const section = sections.includes(params.get('section')) ? params.get('section') : 'all';
  const sortBy = Object.hasOwn(sorts,params.get('sort')) ? params.get('sort') : 'relevance';
  const page = Math.max(1,Math.min(99999,parseInt(params.get('page'),10)||1));
  const amount = name => /^\d{1,10}(?:\.\d{1,2})?$/.test(params.get(name)) ? params.get(name) : '';
  const city = (params.get('city') || '').trim().slice(0,80);
  const filters = { section,sortBy,city,minPrice:amount('minPrice'),maxPrice:amount('maxPrice') };
  const [result,setResult] = useState(null);
  const [retry,setRetry] = useState(0);
  const [invalid,setInvalid] = useState(false);
  const input = useRef(null);
  const filterForm = useRef(null);
  const key = JSON.stringify({...filters,search:query,page,limit:20});
  const done = result?.key===key ? result : null;
  const pagination = done?.pagination;
  const price = new Intl.NumberFormat(i18n.language || 'en',{style:'currency',currency:'MAD'});
  useEffect(()=>{
    setInvalid(false);
    if (!query) return;
    const controller = new AbortController();
    searchMarketplace(JSON.parse(key),controller.signal).then(data=>{
      if (!controller.signal.aborted) setResult({key,...data});
    }).catch(error=>{
      if (!controller.signal.aborted) setResult({key,error:true,invalid:error.response?.status===422});
    });
    return ()=>controller.abort();
  },[key,query,retry]);

  function change(changes) {
    const values = { q:query,section,sort:sortBy,city,minPrice:filters.minPrice,maxPrice:filters.maxPrice,...changes };
    setParams(Object.fromEntries(Object.entries(values).filter(([,value])=>value)));
  }

  function apply(q, selected = section) {
    if (!filterForm.current.reportValidity()) return;
    const values = Object.fromEntries(new FormData(filterForm.current));
    if (values.minPrice && values.maxPrice && +values.minPrice>+values.maxPrice) return setInvalid(true);
    setInvalid(false);
    change({ ...values, q:q.trim(), section:selected });
  }

  return <main className="catalog-discovery container rk-results">
    <h1>{t('catalogDiscovery.title')}</h1>
    <SmartSearch key={query} inputRef={input} initial={query} filters={filters} onSearch={apply}/>
    <div className="rk-tabs" role="group" aria-label={t('catalogDiscovery.section')}>
      {['all',...sections].map(value=><button type="button" key={value} aria-pressed={section===value}
        onClick={()=>apply(input.current.value,value)}>{value==='all'?copy.all:copy.label(value)}</button>)}
    </div>
    <form className="rk-filters" ref={filterForm} key={key} onSubmit={event=>{
      event.preventDefault();
      apply(input.current.value);
    }}>
      <label>{t('catalogDiscovery.listingCity')}<input name="city" defaultValue={city} maxLength={80} dir="auto"/></label>
      {['minPrice','maxPrice'].map(name=><label key={name}>{name==='minPrice'?copy.min:copy.max}
        <input type="number" min="0" step="0.01" max="9999999999" name={name} defaultValue={filters[name]}/></label>)}
      <label>{t('catalogDiscovery.sort')}<select name="sort" defaultValue={sortBy}>
        {Object.entries(sorts).map(([value,label])=><option key={value} value={value}>{t('catalogDiscovery.'+label)}</option>)}
      </select></label>
      <button className="btn btn-primary">{t('products.search')}</button>
      <button type="button" className="btn btn-outline" onClick={e=>{e.currentTarget.form.reset();setInvalid(false);setParams({q:query});}}>{copy.clear}</button>
    </form>
    <small>{copy.hint}</small>
    {pagination && <AlertButton kind="search" value={{ search:query,section,city,minPrice:filters.minPrice,maxPrice:filters.maxPrice }}/>}
    {invalid && <p role="alert">{copy.range}</p>}
    {!query && <p>{t('catalogDiscovery.enter')}</p>}
    {query && !done && <LoadingSkeleton label={t('common.loading')} />}
    {done?.invalid ? <p role="alert">{filters.maxPrice && +filters.minPrice>+filters.maxPrice?copy.range:copy.terms}</p>
      : done?.error && <ServiceUnavailableState onRetry={()=>{setResult(null);setRetry(n=>n+1);}}/>}
    {pagination && <p aria-live="polite">{t('catalogDiscovery.results',{count:pagination.total,query})}</p>}
    {pagination?.total===0 && <SearchNoMatch query={query} section={section} city={city}/>}
    <div className="catalog-discovery__cards">
      {done?.items?.map(item=><Link key={item.section+item.id} className="catalog-discovery__card" to={target(item)}>
        <div className="catalog-discovery__picture"><MarketplaceImage source={item.image} alt={item.title} loading="lazy"/></div>
        <small>{copy.label(item.section)}</small><strong dir="auto">{item.title}</strong>
        {item.city && <span dir="auto">{item.city}</span>}
        <span>{item.price===null?copy.openBudget:<>{item.section==='findit' && copy.budget+': '}<bdi>{price.format(item.price)}</bdi></>}</span>
      </Link>)}
    </div>
    {pagination && (page>1 || page<pagination.totalPages) && <nav className="catalog-discovery__pages" aria-label={t('catalogDiscovery.title')}>
      <button className="btn btn-outline" disabled={page===1} onClick={()=>change({page:Math.min(page-1,pagination.totalPages)})}>{t('products.previous')}</button>
      <span>{t('products.pageOf',{current:page,total:pagination.totalPages})}</span>
      <button className="btn btn-outline" disabled={page>=pagination.totalPages} onClick={()=>change({page:page+1})}>{t('products.next')}</button>
    </nav>}
  </main>;
}

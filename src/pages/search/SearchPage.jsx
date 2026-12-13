import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getProducts } from '../../services/api';
import MarketplaceImage from '../../components/common/MarketplaceImage';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import ServiceUnavailableState from '../../components/common/ServiceUnavailableState';
import SearchNoMatch from '../../components/common/SearchNoMatch';
import { isValidCatalogSearchResponse } from '../../utils/catalogResponse';

const sorts = { relevance: 'relevance', newest: 'newest', price_asc: 'low', price_desc: 'high', rating: 'rating' };

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const { t, i18n } = useTranslation();
  const query = (params.get('q') || '').trim().slice(0, 120);
  const section = params.get('section') === 'mida' ? 'mida' : 'products';
  const sortBy = Object.hasOwn(sorts, params.get('sort')) ? params.get('sort') : 'relevance';
  const page = Math.min(100000, Math.max(1, Number.parseInt(params.get('page') || '1', 10) || 1));
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);
  const key = JSON.stringify([query, section, sortBy, page, retry]);
  const completed = result?.key === key ? result : null;
  const pagination = completed?.pagination;
  const items = completed?.items || [];
  const locale = i18n.resolvedLanguage || i18n.language || 'en';

  useEffect(() => {
    if (!query) return undefined;
    let current = true;
    void getProducts({ search: query, section, sortBy, page, limit: 20 }).then(({ data, headers }) => {
      if (!isValidCatalogSearchResponse(data) || (headers?.['x-rifkando-catalog-source'] && !data.products.length)) {
        throw new Error('Invalid catalog response');
      }
      if (current) setResult({ key, items: data.products, pagination: data.pagination });
    }).catch(() => {
      if (current) setResult({ key, error: true });
    });
    return () => { current = false; };
  }, [key, page, query, section, sortBy]);

  const changeSearch = (changes) => {
    const values = { q: query, section, sort: sortBy, ...changes };
    const next = new URLSearchParams();
    for (const [name, value] of Object.entries(values)) {
      if (value && !(name === 'page' && value === 1)) next.set(name, String(value));
    }
    setParams(next);
  };
  const handleSearch = event => {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('q');
    changeSearch({ q: String(value || '').trim() });
  };

  return <main className="catalog-discovery container">
    <h1>{t('catalogDiscovery.title')}</h1>
    <form onSubmit={handleSearch}>
      <input key={query} name="q" type="search" dir="auto" aria-label={t('catalogDiscovery.placeholder')}
        placeholder={t('catalogDiscovery.placeholder')} defaultValue={query} maxLength={120} />
      <button type="submit" className="btn btn-primary">{t('products.search')}</button>
    </form>
    <div className="catalog-discovery__filters">
      <label>{t('catalogDiscovery.section')}<select value={section} onChange={event => changeSearch({ section: event.target.value })}>
        <option value="products">{t('catalogDiscovery.products')}</option>
        <option value="mida">{t('catalogDiscovery.food')}</option>
      </select></label>
      <label>{t('catalogDiscovery.sort')}<select value={sortBy} onChange={event => changeSearch({ sort: event.target.value })}>
        {Object.entries(sorts).map(([value, label]) => <option key={value} value={value}>{t('catalogDiscovery.' + label)}</option>)}
      </select></label>
    </div>
    {!query && <p>{t('catalogDiscovery.enter')}</p>}
    {query && !completed && <LoadingSkeleton label={t('common.loading')} />}
    {completed?.error && <ServiceUnavailableState onRetry={() => setRetry(value => value + 1)} />}
    {pagination && <p aria-live="polite">{t('catalogDiscovery.results', { count: Number(pagination.total), query })}</p>}
    {pagination && page === 1 && items.length === 0 && Number(pagination.total) === 0 && <SearchNoMatch query={query} section={section} />}
    {items.length > 0 && <div className="catalog-discovery__cards">
      {items.map(item => <Link className="catalog-discovery__card" key={item.id} to={'/product/' + item.id}>
        <div className="catalog-discovery__picture">
          <MarketplaceImage source={item.media?.[0]?.media_url || item.image} alt={item.title} loading="lazy" />
        </div>
        <strong dir="auto">{item.title}</strong>
        {item.listing_city && <span dir="auto">{item.listing_city}</span>}
        <span>{new Intl.NumberFormat(locale, { style: 'currency', currency: 'MAD' }).format(Number(item.price))}</span>
      </Link>)}
    </div>}
    {pagination && (page > 1 || page < Number(pagination.totalPages)) && <nav className="catalog-discovery__pages" aria-label={t('catalogDiscovery.title')}>
      <button type="button" className="btn btn-outline" disabled={page === 1} onClick={() => changeSearch({ page: page - 1 })}>{t('products.previous')}</button>
      <span>{t('products.pageOf', { current: page, total: pagination.totalPages })}</span>
      <button type="button" className="btn btn-outline" disabled={page >= Number(pagination.totalPages)} onClick={() => changeSearch({ page: page + 1 })}>{t('products.next')}</button>
    </nav>}
  </main>;
}

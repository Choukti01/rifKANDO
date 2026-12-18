import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../services/api';
import useAuth from '../hooks/useAuth';
import useFavorites from '../hooks/useFavorites';
import { rankDiscovery } from '../utils/discoveryRanking';
import { getDiscoveryLocale } from '../i18n/discovery';
import './trustCenter.css';

const sections = [
  { key: 'products', path: '/products', collection: 'products', itemPath: '/product' },
  { key: 'food', path: '/food-market', endpoint: '/products', params: { section: 'mida' }, collection: 'products', itemPath: '/product' },
  { key: 'services', path: '/services', collection: 'services', itemPath: '/service' },
  { key: 'courses', path: '/courses', collection: 'courses', itemPath: '/course' },
  { key: 'findit', path: '/findit', endpoint: '/findit/requests', collection: 'requests' },
];

function DiscoverySection({ section, label, copy, context, favorites, viewerId }) {
  const [rows, setRows] = useState(undefined);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void api.get(section.endpoint || section.path, {
      params: { limit: 12, ...section.params },
      signal: controller.signal,
      _skipSessionRefresh: true,
    }).then(response => {
      if (controller.signal.aborted) return;
      const items = response.data?.[section.collection];
      // Offline snapshots are useful for browsing, not for live recommendations.
      setRows(!response.headers?.['x-rifkando-catalog-source'] && Array.isArray(items) ? items : null);
    }).catch(() => {
      if (!controller.signal.aborted) setRows(null);
    });
    return () => controller.abort();
  }, [section, attempt]);

  const picks = rankDiscovery(section.key, rows ?? [], { context, favorites, viewerId });
  return (
    <section className="trust-center__panel" aria-labelledby={`discover-${section.key}`}>
      <h2 id={`discover-${section.key}`}>{label}</h2>
      {rows === undefined ? <p role="status">{copy.pending}</p> : rows === null ? <>
        <p role="status">{copy.failed}</p>
        <button className="discover-control" type="button" onClick={() => { setRows(undefined); setAttempt(value => value + 1); }}>{copy.retry}</button>
      </> : picks.length ? (
        <ul className="discover-list">
          {picks.map(item => (
            <li key={item.id}>
              <Link to={section.itemPath ? `${section.itemPath}/${item.id}` : {
                pathname: section.path,
                search: new URLSearchParams({ search: item.title.slice(0, 120), ...(item.category ? { category: item.category } : {}) }).toString(),
              }}><bdi>{item.title}</bdi></Link>
            </li>
          ))}
        </ul>
      ) : <p>{copy.empty}</p>}
      <Link to={section.path} aria-label={`${copy.browse}: ${label}`}>{copy.browse}</Link>
    </section>
  );
}

export default function DiscoverPage() {
  const { i18n } = useTranslation();
  const { locale, copy } = getDiscoveryLocale(i18n.resolvedLanguage || i18n.language);
  const { state: context } = useLocation();
  const { user } = useAuth();
  const { favorites, loading } = useFavorites();
  const [optInFor, setOptInFor] = useState(null);
  const personalized = user?.id != null && optInFor === user.id;
  return (
    <div className="trust-center" lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'}>
      <header className="trust-center__header">
        <h1>{copy.title}</h1>
        <p>{copy.intro}</p>
        {user?.id != null && <label className="discover-control">
          <input type="checkbox" checked={personalized} disabled={loading} onChange={event => setOptInFor(event.target.checked ? user.id : null)} />
          {copy.saved}
        </label>}
      </header>
      <div className="trust-center__grid">
        {sections.map((section, index) => <DiscoverySection key={section.key} section={section} label={copy.names[index]}
          copy={copy} context={context} favorites={personalized ? favorites : []} viewerId={user?.id} />)}
      </div>
    </div>
  );
}

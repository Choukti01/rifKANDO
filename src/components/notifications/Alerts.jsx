import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import useAuth from '../../hooks/useAuth';
import api from '../../services/api';
import { alertCopy } from './alertCopy';
import { useSearchText } from '../../pages/search/SmartSearch';
import './alerts.css';

function useRules() {
  const { i18n } = useTranslation();
  const text = alertCopy(i18n.language);
  const [rules,setRules] = useState(null);
  const [busy,setBusy] = useState(false);
  const load = useCallback(async signal=>{
    try {
      const {data} = await api.get('/alert-rules',{signal});
      if (!signal?.aborted) setRules(Array.isArray(data?.rules) ? data.rules : false);
    } catch { if (!signal?.aborted) setRules(false); }
  },[]);
  useEffect(()=>{
    const controller = new AbortController();
    load(controller.signal);
    return ()=>controller.abort();
  },[load]);
  async function toggle(rule,kind,value) {
    if (busy) return;
    setBusy(true);
    try {
      if (rule) await api.delete('/alert-rules/'+rule.id);
      else await api.post('/alert-rules',{kind,value});
      await load();
      toast.success(text.updated);
    } catch (error) { toast.error(error.response?.status===409 ? text.limit : text.failed); }
    finally { setBusy(false); }
  }
  return {text,rules,toggle,busy,load};
}

export function AlertButton({kind,value}) {
  const {user,isAuthenticated} = useAuth();
  if (!isAuthenticated || !user?.id || (kind==='follow' && Number(user.id)===value)) return null;
  return <RuleButton key={user.id} kind={kind} value={value}/>;
}

function RuleButton({kind,value}) {
  const {text,rules,toggle,busy} = useRules();
  if (!rules) return rules===false ? <Link className="rk-alert-btn" to="/alerts">{text.title}</Link> : null;
  const follow = kind==='follow';
  const existing=rules.find(r=>r.kind===kind && r.target===(follow?String(value):JSON.stringify(value)));
  const paused=rules.some(r=>r.kind===(follow?'muteFollow':'muteSearch'));
  return <div className="rk-alert-action">
    <button type="button" className="rk-alert-btn" disabled={busy} aria-pressed={!!existing}
      onClick={()=>toggle(existing,kind,value)}>{follow?(existing?text.unfollow:text.follow):(existing?text.saved:text.save)}</button>
    {paused && <Link to="/alerts">{text.paused}</Link>}
  </div>;
}

function Settings() {
  const {t} = useTranslation();
  const {text,rules,toggle,busy,load} = useRules();
  const copy = useSearchText();
  return <main className="container rk-alerts">
    <h1>{text.title}</h1><p>{text.lead}</p>
    {rules===null ? <p role="status">{t('common.loading')}</p> : rules===false ?
      <p role="alert">{text.failed} <button className="rk-alert-btn" onClick={()=>load()}>{text.retry}</button></p> : <>
      <section>{['price','stock','findit','muteFollow','muteSearch'].map(kind=>{
        const row=rules.find(r=>r.kind===kind);
        const on=kind.startsWith('mute')?!row:!!row;
        return <label key={kind}><span>{text[kind]}</span>
          <input type="checkbox" role="switch" checked={on} disabled={busy} onChange={()=>toggle(row,kind)}/>
        </label>;
      })}</section>
      {['search','follow'].map(kind=>{
        const rows=rules.filter(r=>r.kind===kind);
        return <section key={kind}>
          <h2>{kind==='search'?text.searches:text.following} ({rows.length})</h2>
          {!rows.length && <p>{text.empty}</p>}
          {rows.map(row=>{
            let path='/profile/'+row.target;
            let name=row.seller_name || '#'+row.target;
            if (kind==='search') {
              const {search,section,city,minPrice,maxPrice}=JSON.parse(row.target);
              path='/search?'+new URLSearchParams({q:search,section,city,minPrice,maxPrice});
              name=[search,section==='all'?copy.all:copy.label(section),city,minPrice && copy.min+' '+minPrice,maxPrice && copy.max+' '+maxPrice].filter(Boolean).join(' · ');
            }
            return <div className="rk-rule" key={row.id}><Link dir="auto" to={path}>{name}</Link>
              <button className="rk-alert-btn" disabled={busy} aria-label={text.remove+': '+name} onClick={()=>toggle(row)}>{kind==='follow'?text.unfollow:text.remove}</button>
            </div>;
          })}
          {kind==='search' && <Link to="/products">{text.products}</Link>}
        </section>;
      })}
    </>}
  </main>;
}

export default function Alerts() {
  const {user}=useAuth();
  return <Settings key={user?.id}/>;
}

import { useEffect } from 'react';
import api from '../services/api';
import useAuth from './useAuth';

const recent = new Map();

export default function useGrowthVisit(kind, routeId, loadedId) {
  const { user } = useAuth() || {};
  useEffect(() => {
    const id = Number(routeId);
    if (!user?.id || !id || id !== Number(loadedId) || navigator.doNotTrack === '1') return;
    const key = [user.id, kind, id].join(':');
    let timer;
    function schedule() {
      clearTimeout(timer);
      if (document.hidden || Date.now() - (recent.get(key) || 0) < 1800000) return;
      timer = setTimeout(() => {
        if (recent.size >= 500) recent.delete(recent.keys().next().value);
        recent.set(key, Date.now());
        api.post('/growth/visit', { kind, id }).catch(() => {});
      }, 2000);
    }
    schedule();
    document.addEventListener('visibilitychange', schedule);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [kind, routeId, loadedId, user?.id]);
}

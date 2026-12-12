import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../../services/api';
import useAuth from '../../hooks/useAuth';
import { GuideContext } from './guideStore';

export default function GuideProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id;
  const [record, setRecord] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [failedId, setFailedId] = useState(null);
  const pendingRef = useRef(null);
  const revisionRef = useRef(0);
  const activeRef = useRef(null);

  useEffect(() => {
    if (!userId) return undefined;
    activeRef.current = userId;
    const revision = revisionRef.current;
    let active = true;
    api.get('/onboarding').then(({ data }) => {
      if (active && revision === revisionRef.current) setRecord({ userId, progress: data?.progress || null });
    }).catch(() => { /* Onboarding never blocks an otherwise valid session. */ });
    return () => { active = false; activeRef.current = null; };
  }, [userId]);

  const save = useCallback(async (change) => {
    if (!userId || pendingRef.current?.userId === userId) return false;
    const operation = { userId };
    pendingRef.current = operation;
    revisionRef.current += 1;
    setBusyId(userId);
    setFailedId(null);
    try {
      const { data } = await api.post('/onboarding', change);
      if (activeRef.current !== userId || !data || !Object.hasOwn(data, 'progress')) return false;
      setRecord({ userId, progress: data.progress });
      return true;
    } catch (error) {
      if (activeRef.current === userId) {
        const current = error.response?.data;
        if (error.response?.status === 409 && current && Object.hasOwn(current, 'progress')) setRecord({ userId, progress: current.progress });
        setFailedId(userId);
      }
      return false;
    } finally {
      if (pendingRef.current === operation) {
        pendingRef.current = null;
        setBusyId(null);
      }
    }
  }, [userId]);
  return <GuideContext.Provider value={{
    progress: record?.userId === userId ? record?.progress : null,
    busy: Boolean(userId && busyId === userId),
    failed: Boolean(userId && failedId === userId),
    save,
  }}>{children}</GuideContext.Provider>;
}

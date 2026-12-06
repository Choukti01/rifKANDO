import { useEffect, useRef, useState } from 'react';
import { listingDraftKey, readListingDraft, serializeListingDraft } from '../utils/listingDraft';

export default function useListingComposer(userId, kind, defaults) {
  const key = listingDraftKey(userId, kind);
  const [restored] = useState(() => {
    try { return key ? readListingDraft(localStorage.getItem(key), defaults) : null; }
    catch { return null; }
  });
  const [form, setForm] = useState(restored?.form ?? defaults);
  const [media, setMedia] = useState(restored?.media ?? []);
  const [published, setPublished] = useState(null);
  const [draftState, setDraftState] = useState(restored ? 'restored' : 'idle');
  const [uploading, setUploading] = useState(false);
  const submitting = useRef(false);
  const hasDraft = media.length > 0 || Object.keys(defaults).some(k => k !== 'food_confirmed' && defaults[k] !== form[k]);

  useEffect(() => {
    if (!key || published) return;
    try {
      if (hasDraft) localStorage.setItem(key, serializeListingDraft(form, media));
      else localStorage.removeItem(key);
      setDraftState(current => hasDraft ? (current === 'restored' ? current : 'saved') : 'idle');
    } catch {
      setDraftState('unavailable');
    }
  }, [key, form, media, hasDraft, published]);

  const complete = (product) => {
    setPublished(product);
    try { if (key) localStorage.removeItem(key); } catch { /* Publishing already succeeded. */ }
  };
  return { form, setForm, media, setMedia, published, complete, draftState, uploading, setUploading, submitting };
}

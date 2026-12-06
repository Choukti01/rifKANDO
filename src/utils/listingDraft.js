export const LISTING_DRAFT_TTL = 7 * 24 * 60 * 60 * 1000;

export function listingDraftKey(userId, kind) {
  return userId ? `rifkando:listing-draft:v1:${encodeURIComponent(userId)}:${kind}` : null;
}

const normalizeMedia = (media) => (Array.isArray(media) ? media : []).filter(item =>
  ['image', 'video'].includes(item?.type) && typeof item.url === 'string' &&
  item.url.length <= 2048 && /^(?:https?:\/\/|\/uploads\/)/i.test(item.url)
).slice(0, 10).map(({ url, type }) => ({ url, type }));

export function readListingDraft(raw, defaults, now = Date.now()) {
  try {
    const draft = JSON.parse(raw);
    if (!Number.isFinite(draft?.savedAt) || draft.savedAt > now || now - draft.savedAt >= LISTING_DRAFT_TTL) return null;
    const form = { ...defaults };
    for (const key of Object.keys(defaults)) {
      const value = draft.form?.[key];
      if (key !== 'food_confirmed' && typeof value === typeof defaults[key] &&
          (typeof value !== 'string' || value.length <= 6000)) form[key] = value;
    }
    if (form.food_channel && !['market', 'kitchen'].includes(form.food_channel)) {
      form.food_channel = defaults.food_channel;
      form.category = defaults.category;
    }
    return { form, media: normalizeMedia(draft.media) };
  } catch {
    return null;
  }
}

export function serializeListingDraft(form, media, now = Date.now()) {
  return JSON.stringify({ savedAt: now, form: { ...form, ...(Object.hasOwn(form, 'food_confirmed') && { food_confirmed: false }) }, media: normalizeMedia(media) });
}

export const listingPath = (id) => {
  const numeric = Number(id);
  return Number.isSafeInteger(numeric) && numeric > 0 ? `/product/${numeric}` : null;
};

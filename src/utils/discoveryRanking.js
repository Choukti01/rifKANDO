const normalize = (value) => String(value ?? '').normalize('NFKD')
  .toLowerCase().replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const words = (value) => new Set(normalize(value).split(' ').filter(word => word.length >= 3));
const key = (section, id) => `${section === 'food' ? 'products' : section}:${id}`;
const savedSections = { product: 'products', course: 'courses', service: 'services' };

export function rankDiscovery(section, rows, { context, favorites = [], viewerId, limit = 3 } = {}) {
  const supported = favorites.filter(item => Object.hasOwn(savedSections, item.type));
  const saved = new Set(supported
    .map(item => key(savedSections[item.type], item.item_id)));
  const interest = words(supported.slice(0, 50).map(item => item.title).join(' '));
  const contextWords = words(context?.title);
  const category = normalize(context?.category);
  const excluded = context ? key(context.section, context.id) : null;
  const seen = new Set();
  return rows.flatMap((row, index) => {
    if (!/^[1-9]\d*$/.test(String(row?.id)) || typeof row.title !== 'string' || !row.title.trim()) return [];
    if (section === 'findit' && row.status !== 'active') return [];
    if (section !== 'findit' && row.status && row.status !== 'published') return [];
    if (['products', 'food'].includes(section) && (
      !(Number(row.stock) > 0) || ((row.marketplace_section || 'products') !== (section === 'food' ? 'mida' : 'products'))
    )) return [];
    const owner = row.seller_id ?? row.provider_id ?? row.instructor_id;
    if (viewerId != null && owner != null && String(viewerId) === String(owner)) return [];
    const itemKey = key(section, row.id);
    if (seen.has(itemKey) || saved.has(itemKey) || itemKey === excluded) return [];
    seen.add(itemKey);
    const titleWords = [...words(row.title)];
    const score = (category && category === normalize(row.category) ? 8 : 0)
      + titleWords.filter(word => contextWords.has(word)).length * 3
      + titleWords.filter(word => interest.has(word)).length;
    return [{ row, score, index }];
  }).sort((a, b) => b.score - a.score || a.index - b.index).slice(0, limit).map(({ row }) => row);
}

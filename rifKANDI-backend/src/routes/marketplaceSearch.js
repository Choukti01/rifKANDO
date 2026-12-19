const { normalizeSearchText, sqlNormalize, buildCityFilter } = require('../utils/catalogSearch');

// Small, reviewed concept groups. Never spell-correct IDs, prices or arbitrary names.
const concepts = [
  'camera cameras photo photography photographer photographie photographe كاميرا تصوير مصور',
  'phone phones smartphone telephone هاتف هواتف tilifunat',
  'computer computers laptop ordinateur حاسوب كمبيوتر',
  'honey miel عسل', 'olive olives زيتون', 'oil huile زيت',
  'tomato tomatoes tomate طماطم', 'potato potatoes بطاطس',
  'programming coding programmation برمجة', 'design designer تصميم مصمم',
  'bike bicycle velo دراجة', 'bread pain خبز', 'coffee cafe قهوة'
].map(group => group.split(' '));

function near(a,b) {
  if (a.length < 5 || Math.abs(a.length-b.length)>1 || !/^\p{L}+$/u.test(a)) return false;
  if (a.length > b.length) [a,b] = [b,a];
  let i = 0;
  while (i<a.length && a[i]===b[i]) i++;
  if (a.length !== b.length) return a.slice(i) === b.slice(i+1);
  return a.slice(i+1) === b.slice(i+1) ||
    (a[i] === b[i+1] && a[i+1] === b[i] && a.slice(i+2) === b.slice(i+2));
}
function alternatives(term) {
  const group = concepts.find(g => g.includes(term)) || concepts.find(g => g.some(word => near(term,word)));
  return [...new Set([term,...(group || [])])];
}

const ordering = {
  relevance: 'quality, placement', newest:'created_at DESC',
  price_asc:'CASE WHEN amount IS NULL THEN 1 ELSE 0 END, amount ASC',
  price_desc:'CASE WHEN amount IS NULL THEN 1 ELSE 0 END, amount DESC',
  rating:'COALESCE(rating,0) DESC'
};

function buildQuery(input, dialect, flags) {
  const { search, section='all', city='', sortBy='relevance', page='1', limit='20', minPrice='', maxPrice='' } = input;
  if (![search,section,city,sortBy,page,limit,minPrice,maxPrice].every(v=>typeof v==='string') ||
      search.length>120 || city.length>80 || !Object.hasOwn(ordering,sortBy) ||
      !['all','products','mida','courses','services','findit'].includes(section) ||
      !/^[1-9]\d{0,4}$/.test(page) || !/^(?:6|20)$/.test(limit) ||
      [minPrice,maxPrice].some(v=>v && !/^\d{1,10}(?:\.\d{1,2})?$/.test(v)) ||
      (minPrice && maxPrice && +minPrice > +maxPrice)) return null;
  const terms = [...new Set(normalizeSearchText(search).trim().split(/\s+/).filter(Boolean))];
  if (!terms.length || terms.length > 12) return null;
  const sources = [];
  if (['all','products','mida'].includes(section)) sources.push(`
    SELECT COALESCE(p.marketplace_section,'products') AS section,p.id,p.title,p.image,
      p.price AS amount,COALESCE(NULLIF(TRIM(p.origin_city),''),u.city) AS city,
      p.description,p.category,p.rating,p.created_at
    FROM products p JOIN users u ON u.id=p.seller_id
    WHERE p.status='published' AND COALESCE(p.marketplace_section,'products') IN ('products','mida')
      AND COALESCE(u.marketplace_status,'active')='active'
      AND NOT EXISTS (SELECT 1 FROM cod_fulfillments f WHERE f.seller_id=p.seller_id
        AND f.commission_payment_status='due' AND f.commission_due_at<=CURRENT_TIMESTAMP)`);
  for (const [key,owner] of [['services','provider_id'],['courses','instructor_id']]) {
    if (flags[key] && (section==='all'||section===key)) sources.push(`
      SELECT '${key}' AS section,p.id,p.title,p.image,p.price AS amount,u.city,
        p.description,p.category,p.rating,p.created_at
      FROM ${key} p JOIN users u ON u.id=p.${owner}
      WHERE ${key==='courses' ? "COALESCE(p.status,'published')" : 'p.status'}='published'
        AND COALESCE(u.marketplace_status,'active')='active'`);
  }
  if (section==='all'||section==='findit') sources.push(`
    SELECT 'findit' AS section,r.id,r.title,
      (SELECT media_url FROM findit_request_media m WHERE m.request_id=r.id ORDER BY m.display_order,m.id LIMIT 1) AS image,
      NULLIF(r.budget_max,0) AS amount,r.city,r.description,r.category,CAST(NULL AS NUMERIC) AS rating,r.created_at
    FROM findit_requests r JOIN users u ON u.id=r.buyer_id
    WHERE r.status='active' AND COALESCE(u.marketplace_status,'active')='active'`);
  if (!sources.length) return { disabled:true };
  const filters = [], args = [];
  if (section!=='all') { filters.push('section=?'); args.push(section); }
  if (city.trim()) {
    const filter = buildCityFilter('city',city,dialect);
    filters.push(filter.sql); args.push(...filter.values);
  }
  if (minPrice) { filters.push('amount>=CAST(? AS NUMERIC)'); args.push(+minPrice); }
  if (maxPrice) { filters.push('amount<=CAST(? AS NUMERIC)'); args.push(+maxPrice); }
  const pos = dialect==='postgres'?'STRPOS':'INSTR';
  const test = (field,group) => {
    args.push(...group);
    return '('+group.map(()=>pos+'('+field+',?)>0').join(' OR ')+')';
  };
  const groups = terms.map(alternatives);
  const phrase = terms.join(' ');
  args.push(phrase,phrase);
  const titleMatch = groups.map(g=>test('heading',g)).join(' AND ');
  const match = groups.map(g=>test('body',g)).join(' AND ');
  args.push(+limit,(+page-1)*+limit);
  const sql = `WITH catalog AS (${sources.join(' UNION ALL ')}),
    normalized AS (
      SELECT *, ${sqlNormalize('title',dialect)} AS heading,
        ${sqlNormalize("title || ' ' || COALESCE(category,'') || ' ' || COALESCE(description,'')",dialect)} AS body
      FROM catalog ${filters.length ? 'WHERE '+filters.join(' AND '):''}
    ), matches AS (
      SELECT section,id,title,image,amount,city,rating,created_at,
        CASE WHEN TRIM(heading)=? THEN 0 WHEN ${pos}(heading,?)>0 THEN 1
             WHEN ${titleMatch} THEN 2 ELSE 3 END AS quality
      FROM normalized WHERE ${match}
    ), ranked AS (
      SELECT *, ROW_NUMBER() OVER (PARTITION BY section,quality ORDER BY created_at DESC,id DESC) AS placement FROM matches
    ), slice AS (
      SELECT *, ROW_NUMBER() OVER (ORDER BY ${ordering[sortBy]},created_at DESC,section,id DESC) AS seq
      FROM ranked ORDER BY seq LIMIT ? OFFSET ?
    )
    SELECT s.section,s.id,s.title,s.image,s.amount,s.city,n.total
    FROM (SELECT COUNT(*) AS total FROM matches) n LEFT JOIN slice s ON 1=1 ORDER BY s.seq`;
  return {sql,args,limit:+limit};
}

function searchHandler(db,featureFlags) {
  return (req,res) => {
    const query=buildQuery(req.query,db.dialect,featureFlags.getFeatureFlags());
    res.set('Cache-Control','private, no-store');
    if (!query) return res.status(422).json({error:'Invalid search parameters.'});
    if (query.disabled) return res.status(503).json({code:'FEATURE_DISABLED'});
    db.all(query.sql,query.args,(error,rows)=>{
      if (error) {
        console.error('marketplace_search_failed',error.code);
        return res.status(503).json({error:'Search unavailable.'});
      }
      const total=Number(rows[0].total);
      const items=rows.filter(r=>r.id!=null).map(({section,id,title,image,amount,city})=>({
        section,id,title,image,city,price:amount==null?null:Number(amount)
      }));
      res.json({success:true,items,pagination:{total,totalPages:Math.max(1,Math.ceil(total/query.limit))}});
    });
  };
}
module.exports = { buildQuery, searchHandler, alternatives };

const { all, get, run, withTransaction } = require('./bookingProtocolService');
const { suggestMatch } = require('./finditMatchingService');
const { parseFilters, matchesProduct } = require('./savedProductSearchService');
const { matchesCity, normalizeSearchText } = require('../utils/catalogSearch');
const { alternatives } = require('../routes/marketplaceSearch');

const entities = {
  products: ['seller_id','product'], courses:['instructor_id','course'],
  services:['provider_id','service'], findit_requests:['buyer_id','findit']
};
const titles = {
  price:'Price dropped', stock:'Back in stock', follow:'New listing from a seller you follow',
  search:'New match for your search', buyer:'A listing may match your FINDit request',
  seller:'A buyer may need your product'
};
const available = `NOT EXISTS (SELECT 1 FROM cod_fulfillments debt
  WHERE debt.seller_id=p.seller_id AND debt.commission_payment_status='due'
    AND debt.commission_due_at<=CURRENT_TIMESTAMP)`;

function matches(rule, item) {
  const f = parseFilters(rule);
  if (!f || (f.section !== 'all' && f.section !== item.section)) return false;
  if (f.city && !matchesCity(f.city,item.city)) return false;
  if ((f.minPrice || f.maxPrice) && item.price == null) return false;
  if (f.minPrice && +item.price < +f.minPrice || f.maxPrice && +item.price > +f.maxPrice) return false;
  const body = normalizeSearchText([item.title,item.category,item.description].join(' '));
  return normalizeSearchText(f.search).trim().split(/\s+/).every(term =>
    alternatives(term).some(word=>body.includes(word)));
}

async function processEvent(tx,event,flags) {
  const { entity, reason, item_id:id, created_at:at } = event;
  if (!Object.hasOwn(entities,entity) || (['courses','services'].includes(entity) && !flags[entity])) return;
  const [owner,type] = entities[entity];
  const item = await get(tx,`SELECT p.*,u.city AS account_city FROM ${entity} p JOIN users u ON u.id=p.${owner}
    WHERE p.id=? AND p.status=? AND COALESCE(u.marketplace_status,'active')='active'
    ${type==='product'?'AND '+available:''}`,[id,type==='findit'?'active':'published']);
  if (!item) return;
  item.section = type==='product' ? item.marketplace_section || 'products' : type==='findit'?'findit':entity;
  item.city = type==='product' ? item.origin_city?.trim() || item.account_city : type==='findit'?item.city:item.account_city;
  if (type==='findit') item.price = +item.budget_max || null;
  const href = type==='findit' ? '/findit?'+new URLSearchParams({search:item.title.slice(0,100)}) : '/'+type+'/'+id;
  const recipients = new Map();
  function offer(user,kind,link=href,title=item.title) {
    const uid=Number(user);
    if (uid===Number(item[owner]) && kind!=='seller' && kind!=='buyer') return;
    if (!recipients.has(uid)) recipients.set(uid,{kind,link,title});
  }

  if (reason !== 'published') {
    if ((reason==='price' && !(Number(item.price)<Number(event.old_price))) ||
        (type==='product' && !(item.stock>0))) return;
    const fans=await all(tx,`SELECT f.user_id FROM favorites f JOIN alert_rules a ON a.user_id=f.user_id
      WHERE f.item_type=? AND f.item_id=? AND a.kind=? AND f.created_at<=? AND a.created_at<=?`,
      [type,id,reason,at,at]);
    fans.forEach(f=>offer(f.user_id,reason));
  } else {
    const rules = await all(tx,`SELECT user_id,kind,target FROM alert_rules WHERE created_at<=?
      AND (kind IN ('search','muteSearch','muteFollow','findit') OR (kind='follow' AND target=?))`,
      [at,String(item[owner])]);
    const users = kind=>new Set(rules.filter(r=>r.kind===kind).map(r=>Number(r.user_id)));
    const findit = users('findit'), paused = users('muteSearch'), muted = users('muteFollow');
    if (findit.size && ['product','findit'].includes(type)) {
      const requests = type==='findit' ? [item] : await all(tx,`SELECT r.* FROM findit_requests r
        JOIN users u ON u.id=r.buyer_id WHERE r.status='active' AND u.marketplace_status='active'
        AND r.created_at<=? AND NOT EXISTS (SELECT 1 FROM findit_offers f WHERE f.request_id=r.id AND f.seller_id=?)`,
        [at,item.seller_id]);
      const products = type==='product' ? [item] : await all(tx,`SELECT p.* FROM products p
        JOIN users u ON u.id=p.seller_id WHERE p.status='published' AND p.stock>0 AND u.marketplace_status='active'
        AND p.created_at<=? AND ${available}
        AND NOT EXISTS (SELECT 1 FROM findit_offers f WHERE f.request_id=? AND f.seller_id=p.seller_id)`,[at,id]);
      for (const product of products) {
        product.price_minor = Number(product.price_minor) || Math.round(Number(product.price)*100);
        for (const request of requests) {
          if (!suggestMatch(product,[request])) continue;
          if (findit.has(Number(request.buyer_id))) offer(request.buyer_id,'buyer','/product/'+product.id,product.title);
          if (findit.has(Number(product.seller_id))) offer(product.seller_id,'seller','/seller/dashboard/findit',request.title);
        }
      }
    }
    if (type==='product') {
      const saved=await all(tx,'SELECT id,user_id,filters FROM saved_product_searches WHERE active AND created_at<=? AND user_id<>?',[at,item.seller_id]);
      for(const row of saved) {
        if(paused.has(+row.user_id) || !matchesProduct(parseFilters(row.filters),{...item,origin_city:item.city})) continue;
        const inserted=await run(tx,'INSERT OR IGNORE INTO saved_product_search_notifications (saved_search_id,product_id) VALUES (?,?)',[row.id,item.id]);
        if(inserted.changes) offer(row.user_id,'search');
      }
    }
    for(const rule of rules) {
      if(rule.kind==='search' && !paused.has(+rule.user_id) && matches(rule.target,item)) offer(rule.user_id,'search');
    }
    if(type!=='findit') for(const user of users('follow')) if(!muted.has(user)) offer(user,'follow');
  }

  // Only discovery alerts count toward this cap. No limits on order or payment notices.
  const since = new Date(Date.now()-86400000).toISOString().replace('T',' ').slice(0,19);
  for (const [uid,{kind,link,title}] of recipients) {
    await run(tx,`INSERT INTO notifications (user_id,kind,title,body,href)
      SELECT u.id,?,?,?,? FROM users u WHERE u.id=? AND u.marketplace_status='active'
      AND (SELECT COUNT(*) FROM notifications n WHERE n.user_id=u.id AND n.kind LIKE 'smart.%' AND n.created_at>=?)<8
      AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.user_id=u.id AND n.href=? AND n.created_at>=?
        AND n.kind LIKE 'smart.%' AND (n.kind=? OR (n.kind IN ('smart.follow','smart.search','smart.buyer') AND ? IN ('smart.follow','smart.search','smart.buyer'))))`,
      ['smart.'+kind,titles[kind],String(title).slice(0,160),link,uid,since,link,since,'smart.'+kind,'smart.'+kind]);
  }
}

async function drain(db, flags) {
  for(let count=0;count<20;count++) {
    const more=await withTransaction(db,async tx=>{
      // Serialize dispatch across replicas so overlapping events share the same daily cap.
      if(db.dialect==='postgres' && !(await get(tx,'SELECT pg_try_advisory_xact_lock(41041, 1) AS acquired')).acquired) return false;
      const event=await get(tx,'SELECT * FROM alert_events ORDER BY id LIMIT 1'+(db.dialect==='postgres'?' FOR UPDATE':''));
      if(!event) return false;
      await processEvent(tx,event,flags);
      await run(tx,'DELETE FROM alert_events WHERE id=?',[event.id]);
      return true;
    });
    if(!more) return false;
  }
  return true;
}
module.exports = { drain, matches };

const { all, get, run, withTransaction } = require('../services/bookingProtocolService');
const { buildQuery } = require('./marketplaceSearch');
const toggles = ['price','stock','findit','muteFollow','muteSearch'];

function target(kind,value) {
  if (toggles.includes(kind)) return '';
  if (kind==='follow' && Number.isSafeInteger(value) && value>0) return String(value);
  if (kind!=='search' || !value || typeof value.search!=='string') return null;
  const filters = { search:value.search.trim(), section:value.section ?? 'all', city:value.city ?? '',
    minPrice:value.minPrice ?? '', maxPrice:value.maxPrice ?? '' };
  if (!buildQuery(filters,'postgres',{courses:true,services:true})) return null;
  return JSON.stringify(filters);
}

module.exports = function alertRoutes(db,protect,limit) {
  const router = require('express').Router();
  router.use(protect, limit, (req,res,next)=>{
    res.set('Cache-Control','private, no-store');
    next();
  });
  router.get('/',async(req,res)=>{
    try {
      const rules=await all(db,`SELECT a.id,a.kind,a.target,u.name AS seller_name
        FROM alert_rules a LEFT JOIN users u ON u.id=CASE WHEN a.kind='follow' THEN CAST(a.target AS BIGINT) END
        WHERE a.user_id=? ORDER BY a.id DESC`,[req.user.id]);
      res.json({rules});
    } catch { res.sendStatus(503); }
  });
  router.post('/',async(req,res)=>{
    const {kind,value}=req.body || {};
    const uid=Number(req.user.id);
    const key=target(kind,value);
    if (key===null || (kind==='follow' && uid===value)) return res.sendStatus(422);
    try {
      const status=await withTransaction(db,async tx=>{
        if (kind==='follow' && !await get(tx,`SELECT id FROM users WHERE id=? AND marketplace_status='active'
          AND (role='seller' OR seller_type IS NOT NULL OR EXISTS(SELECT 1 FROM products WHERE seller_id=users.id AND status='published')
          OR EXISTS(SELECT 1 FROM services WHERE provider_id=users.id AND status='published')
          OR EXISTS(SELECT 1 FROM courses WHERE instructor_id=users.id AND status='published'))`,[value])) return 404;
        if (await get(tx,'SELECT id FROM alert_rules WHERE user_id=? AND kind=? AND target=?',[uid,kind,key])) return 200;
        const row=await get(tx,'SELECT COUNT(*) AS total FROM alert_rules WHERE user_id=? AND kind=?',[uid,kind]);
        if (+row.total >= (kind==='follow'?100:20)) return 409;
        await run(tx,'INSERT INTO alert_rules(user_id,kind,target) VALUES(?,?,?) ON CONFLICT DO NOTHING',[uid,kind,key]);
        return 201;
      });
      res.sendStatus(status);
    } catch { res.sendStatus(503); }
  });
  router.delete('/:id',async(req,res)=>{
    const id=Number(req.params.id);
    if(!Number.isSafeInteger(id)||id<1) return res.sendStatus(422);
    try {
      await run(db,'DELETE FROM alert_rules WHERE id=? AND user_id=?',[id,req.user.id]);
      res.sendStatus(204);
    } catch { res.sendStatus(503); }
  });
  return router;
};

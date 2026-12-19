const {get,all}=require('../services/bookingProtocolService');

module.exports = (db,flags)=>async(req,res)=>{
  res.set('Cache-Control','private, no-store');
  const uid=req.user.id;
  const page=Number(req.query.page ?? 1);
  if(!Number.isSafeInteger(page)||page<1||page>100000) return res.sendStatus(400);
  const {courses,services}=flags();
  try {
    const counts=await get(db,`SELECT
      (SELECT COUNT(*) FROM messages WHERE receiver_id=? AND is_read=FALSE) AS unread,
      (SELECT COUNT(*) FROM favorites WHERE user_id=?) AS saved,
      (SELECT COUNT(*) FROM findit_offers f JOIN findit_requests r ON f.request_id=r.id
        WHERE r.buyer_id=? AND r.status='active' AND f.status='active') AS offers,
      (SELECT COUNT(*) FROM service_orders WHERE buyer_id=? AND status='submitted') AS reviews,
      (SELECT COUNT(*) FROM orders WHERE user_id=?) AS orders`,Array(5).fill(uid));
    const library=courses?await all(db,`SELECT c.id,c.title,e.progress FROM enrollments e
      JOIN courses c ON c.id=e.course_id WHERE e.user_id=? AND c.status='published'
      AND EXISTS(SELECT 1 FROM course_bank_transfers p WHERE p.course_id=c.id AND p.buyer_id=e.user_id
        AND p.payment_status='verified')
      ORDER BY CASE WHEN e.progress BETWEEN 1 AND 99 THEN 0 WHEN e.progress=0 THEN 1 ELSE 2 END,
        e.id DESC LIMIT 7 OFFSET ?`,[uid,(page-1)*6]):[];
    const activity=await all(db,`SELECT id,kind,created_at FROM (
      SELECT id,'orders' AS kind,created_at FROM orders WHERE user_id=?
      UNION ALL SELECT id,'findit',created_at FROM findit_requests WHERE buyer_id=?
      ${services?"UNION ALL SELECT id,'services',created_at FROM service_orders WHERE buyer_id=?":''}
      ) recent ORDER BY created_at DESC,id DESC,kind LIMIT 5`,Array(services?3:2).fill(uid));
    if(!services) counts.reviews=0;
    res.json({counts:Object.fromEntries(Object.entries(counts).map(([k,v])=>[k,Number(v)])),
      courses,services,library:library.slice(0,6),more:library.length>6,activity});
  } catch(error) {
    console.error('buyer_overview_failed',error.code);
    res.sendStatus(503);
  }
};

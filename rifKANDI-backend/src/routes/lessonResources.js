const express = require('express');
const { get, all, run, withTransaction } = require('../services/bookingProtocolService');
const { createMediaStore, PART, formats } = require('../services/lessonStorage');

const MiB = 1024*1024;
const MAX_OWNER = 500*MiB;
const clean = value => typeof value==='string' ? value.trim().replace(/[\x00-\x1f]/g,'') : '';
const positive = value => /^[1-9]\d{0,14}$/.test(value);
function urlOf(value) {
  try {
    const u=new URL(value);
    if(u.protocol==='https:' && !u.username && !u.password && !u.port && u.href.length<=2048) return u.href;
  } catch { /* invalid link */ }
  return null;
}
function fail(status,code) { throw Object.assign(new Error(code),{httpStatus:status}); }
const endpoint=fn=>async(req,res,next)=>{
  try { await fn(req,res,next); }
  catch(error) {
    if(!error.httpStatus) console.error('lesson_resource_error',error.name,error.code);
    res.status(error.httpStatus||503).json({code:error.httpStatus?error.message:'unavailable'});
  }
};

async function cleanup(db,store=createMediaStore()) {
  const stale=await all(db,`SELECT * FROM lesson_resources WHERE lesson_id IS NULL OR state='discard'
    OR (state='pending' AND expires_ms<?) ORDER BY id LIMIT 30`,[Date.now()]);
  for(const row of stale) {
    try {
      const claim=await run(db,`UPDATE lesson_resources SET state='discard' WHERE id=? AND
        (lesson_id IS NULL OR state='discard' OR (state='pending' AND expires_ms<?))`,[row.id,Date.now()]);
      if(!claim.changes) continue;
      await store.remove(row);
      await run(db,"DELETE FROM lesson_resources WHERE id=? AND state='discard'",[row.id]);
    } catch { console.error('lesson_resource_cleanup_failed',row.id); }
  }
}

function routes({db,protect,optionalProtect,requireSeller,store=createMediaStore(),budget=Number(process.env.COURSE_STORAGE_MB)}) {
  const router=express.Router({mergeParams:true});
  const cap=Number.isSafeInteger(budget) && budget>0 && budget<=9000 ? budget*MiB : 0;
  router.use((req,res,next)=>{
    res.set('Cache-Control','private, no-store');
    if(!positive(req.params.courseId)||!positive(req.params.lessonId)) return res.sendStatus(404);
    next();
  });
  const access=write=>endpoint(async(req,res,next)=>{
    const {courseId,lessonId}=req.params;
    const lesson=await get(db,`SELECT c.instructor_id,c.status,l.is_preview,l.delivery_type
      FROM course_lessons l JOIN courses c ON c.id=l.course_id WHERE l.course_id=? AND l.id=?`,[courseId,lessonId]);
    if(!lesson) fail(404,'missing');
    req.owner=Number(lesson.instructor_id)===Number(req.user?.id);
    if(!req.owner) {
      if(write || lesson.status!=='published') fail(403,'locked');
      if(!lesson.is_preview && (!req.user || !await get(db,`SELECT e.id FROM enrollments e
        JOIN course_bank_transfers p ON p.course_id=e.course_id AND p.buyer_id=e.user_id
        WHERE e.user_id=? AND e.course_id=? AND p.payment_status='verified'`,[req.user.id,courseId]))) fail(403,'locked');
    }
    next();
  });
  async function find(req) {
    const {rid,lessonId}=req.params;
    if(!positive(rid)) fail(404,'missing');
    const row=await get(db,"SELECT * FROM lesson_resources WHERE lesson_id=? AND id=? AND state<>'discard'",[lessonId,rid]);
    if(!row) fail(404,'missing');
    return row;
  }
  router.get('/',optionalProtect,access(false),endpoint(async(req,res)=>{
    const items=await all(db,`SELECT id,label,mime,bytes,url FROM lesson_resources
      WHERE lesson_id=? AND state='ready' ORDER BY id`,[req.params.lessonId]);
    if(!req.owner) return res.json({items});
    const usage=await get(db,'SELECT COALESCE(SUM(bytes),0) AS used FROM lesson_resources WHERE owner_id=?',[req.user.id]);
    res.json({items,used:Number(usage.used),limit:MAX_OWNER,enabled:cap>0});
  }));
  router.get('/:rid/open',optionalProtect,access(false),endpoint(async(req,res)=>{
    const row=await find(req);
    if(row.state!=='ready') fail(404,'missing');
    res.json({url:row.url||await store.read(row)});
  }));

  router.use(protect,requireSeller,access(true));
  router.post('/',endpoint(async(req,res)=>{
    const {lessonId}=req.params;
    const owner=req.user.id;
    const {mime,bytes,fingerprint}=req.body||{};
    const label=clean(req.body?.label);
    const link=mime==='link';
    const url=link?urlOf(req.body.url):null;
    if(!label || label.length>200 || (link && !url)) fail(422,'invalid');
    if(!link) {
      if(!cap) fail(503,'disabled');
      if(typeof mime!=='string'|| !Object.hasOwn(formats,mime) || !Number.isSafeInteger(bytes) ||
        bytes<12 || bytes>formats[mime][1]*MiB || typeof fingerprint!=='string'|| !/^[a-f0-9]{64}$/.test(fingerprint)) fail(422,'invalid');
    }
    const size=link?0:bytes;
    const hash=link?require('node:crypto').createHash('sha256').update(url).digest('hex'):fingerprint;
    // Count incomplete and discarded files until their bytes are actually removed.
    const row=await withTransaction(db,async tx=>{
      if(db.dialect==='postgres') await get(tx,'SELECT pg_advisory_xact_lock(42042,1)');
      const existing=await get(tx,'SELECT * FROM lesson_resources WHERE lesson_id=? AND fingerprint=?',[lessonId,hash]);
      if(existing) {
        if(existing.state==='ready') return existing;
        if(!existing.upload_id || existing.state!=='pending' || existing.bytes!=size || existing.mime!==mime || existing.expires_ms<Date.now()) fail(409,'retry');
        return existing;
      }
      const totals=await get(tx,`SELECT SUM(bytes) AS total,SUM(CASE WHEN owner_id=? THEN bytes ELSE 0 END) AS used,
        SUM(CASE WHEN lesson_id=? THEN 1 ELSE 0 END) AS count FROM lesson_resources`,[owner,lessonId]);
      if(Number(totals.count)>=24 || (!link && (Number(totals.total)+size>cap || Number(totals.used)+size>MAX_OWNER))) fail(409,'quota');
      const key=link?null:store.key(mime);
      const saved=await run(tx,`INSERT INTO lesson_resources
        (lesson_id,owner_id,label,mime,bytes,url,object_key,fingerprint,state,expires_ms)
        VALUES (?,?,?,?,?,?,?,?,?,?)`,[lessonId,owner,label,mime,size,url,key,hash,link?'ready':'pending',Date.now()+86400000]);
      return get(tx,'SELECT * FROM lesson_resources WHERE id=?',[saved.lastID]);
    });
    if(row.state==='ready') return res.json({ready:true,id:row.id});
    let completed=[];
    if(!row.upload_id) {
      try {
        row.upload_id=await store.start(row);
        await run(db,'UPDATE lesson_resources SET upload_id=? WHERE id=?',[row.upload_id,row.id]);
      } catch(error) {
        await run(db,"UPDATE lesson_resources SET state='discard' WHERE id=?",[row.id]);
        throw error;
      }
    } else {
      try { completed=(await store.parts(row)).map(p=>p.PartNumber); }
      catch(e) { if(e.$metadata?.httpStatusCode!==404) throw e; return res.json({id:row.id,finalize:true}); }
    }
    res.json({id:row.id,partSize:PART,completed});
  }));
  router.post('/:rid/part',endpoint(async(req,res)=>{
    const row=await find(req);
    const n=req.body?.number;
    if(!cap || row.state!=='pending' || !row.upload_id || row.expires_ms<Date.now() ||
      !Number.isInteger(n) || n<1 || n>Math.ceil(row.bytes/PART)) fail(422,'invalid');
    res.json({url:await store.sign(row,n)});
  }));
  router.post('/:rid/complete',endpoint(async(req,res)=>{
    const row=await find(req);
    if(row.state==='ready') return res.json({ready:true});
    if(!row.upload_id || row.expires_ms<Date.now()) fail(409,'retry');
    if(!await store.finish(row)) {
      await run(db,"UPDATE lesson_resources SET state='discard' WHERE id=? AND state='pending'",[row.id]);
      fail(422,'invalid');
    }
    const saved=await run(db,"UPDATE lesson_resources SET state='ready',upload_id=NULL WHERE id=? AND state='pending' AND lesson_id=?",[row.id,row.lesson_id]);
    if(!saved.changes) fail(409,'retry');
    res.json({ready:true});
  }));
  router.delete('/:rid',endpoint(async(req,res)=>{
    const row=await find(req);
    await run(db,"UPDATE lesson_resources SET state='discard' WHERE id=?",[row.id]);
    await store.remove(row);
    await run(db,'DELETE FROM lesson_resources WHERE id=?',[row.id]);
    res.sendStatus(204);
  }));
  return router;
}
module.exports={routes,cleanup};

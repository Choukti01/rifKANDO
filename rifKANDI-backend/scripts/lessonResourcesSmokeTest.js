const assert=require('node:assert/strict');
const express=require('express');
const {run}=require('../src/services/bookingProtocolService');
const {routes,cleanup}=require('../src/routes/lessonResources');
const {createMediaStore}=require('../src/services/lessonStorage');

async function exercise(db) {
  const client=new(require('@aws-sdk/client-s3').S3Client)({endpoint:'https://fixture.r2.cloudflarestorage.com',region:'auto',
    credentials:{accessKeyId:'fixture',secretAccessKey:'fixture'}});
  const signed=new URL(await createMediaStore({client,privateBucket:'private'}).sign({object_key:'private/course-files/test.mp4',bytes:1000,upload_id:'fixture'},1));
  assert.match(signed.searchParams.get('X-Amz-SignedHeaders'),/content-length/);
  assert(!signed.searchParams.has('x-amz-checksum-crc32'));
  const sql=(s,args=[])=>run(db,s,args);
  for(const id of [1,2,3]) await sql("INSERT INTO users(id,name,email,password,role) VALUES (?,'Test',?,'disabled','seller')",[id,id+'@example.invalid']);
  await sql("INSERT INTO courses(id,title,instructor_id,price,status) VALUES(1,'Test',1,100,'published')");
  await sql("INSERT INTO course_lessons(id,course_id,title,delivery_type,is_preview) VALUES(1,1,'Native','native',false)");
  const removed=[];
  const store={key:()=>require('crypto').randomUUID(),start:()=> 'upload',parts:()=>[{PartNumber:1}],
    sign:()=> 'fixture',read:()=> 'signed',finish:()=>true,remove:r=>removed.push(r.id)};
  const app=express();
  const auth=(req,res,next)=>{if(+req.headers.actor) req.user={id:+req.headers.actor};next();};
  app.use(express.json());
  app.use('/:courseId/:lessonId',routes({db,store,budget:1,protect:auth,optionalProtect:auth,requireSeller:auth}));
  const server=app.listen(0,'127.0.0.1');
  await require('events').once(server,'listening');
  const call=(actor,path='',body,method=body?'POST':'GET')=>fetch('http://127.0.0.1:'+server.address().port+'/1/1'+path,
    {method,headers:{actor,'content-type':'application/json'},body:JSON.stringify(body)});
  try {
    const file={label:'Intro',mime:'video/mp4',bytes:700000,fingerprint:'a'.repeat(64)};
    assert.equal((await call(2,'',file)).status,403);
    assert.equal((await call(1,'',{mime:'link',label:'link',url:'javascript:alert(1)'})).status,422);
    const {id}=await (await call(1,'',file)).json();
    assert(id);
    assert.deepEqual((await (await call(1,'',file)).json()).completed,[1]);
    assert.equal((await call(1,'',{...file,fingerprint:'b'.repeat(64)})).status,409);
    assert.equal((await call(1,'/'+id+'/part',{number:2})).status,422);
    assert.equal((await call(1,'/'+id+'/part',{number:1})).status,200);
    const open='/'+id+'/open';
    assert.equal((await call(1,open)).status,404);
    assert.equal((await call(1,'/'+id+'/complete',{})).status,200);
    assert.equal((await call(0,open)).status,403);
    await sql('INSERT INTO enrollments(user_id,course_id) VALUES(2,1)');
    assert.equal((await call(2,open)).status,403);
    await sql("INSERT INTO course_bank_transfers(purchase_number,course_id,buyer_id,instructor_id,amount_minor,commission_minor,instructor_payout_minor,payment_status) VALUES('TEST',1,2,1,10000,500,9500,'verified')");
    assert.equal((await call(2,open)).status,200);
    assert.equal((await call(3,open)).status,403);
    assert.equal((await call(2,'/'+id,undefined,'DELETE')).status,403);
    await sql('UPDATE course_lessons SET is_preview=true WHERE id=1');
    assert.equal((await call(0,open)).status,200);
    assert.equal((await call(1,'',{mime:'link',label:'Reference',url:'https://example.org'})).status,200);
    assert.equal((await (await call(0)).json()).items.length,2);
    await sql('DELETE FROM course_lessons WHERE id=1');
    await cleanup(db,store);
    assert.equal(removed.length,2);
    console.log('Private lesson resource tests passed');
  } finally { server.close(); }
}
module.exports=exercise;
if(require.main===module){
  process.env.NODE_ENV='test';
  process.env.DATABASE_ENGINE='sqlite';
  process.env.DATABASE_PATH=require('path').join(require('os').tmpdir(),'lesson-'+require('crypto').randomUUID()+'.db');
  const db=require('../src/config/database');
  db.ready.then(()=>exercise(db)).catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>db.close());
}

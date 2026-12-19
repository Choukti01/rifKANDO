const assert = require('node:assert/strict');
const { all, run, withTransaction } = require('../src/services/bookingProtocolService');
const { drain } = require('../src/services/smartAlerts');
const express = require('express');

async function exercise(db) {
  const exec=(sql,args=[])=>run(db,sql,args);
  const flags={courses:true,services:true};
  const flush=()=>drain(db,flags);
  const kinds=async user=>(await all(db,'SELECT kind FROM notifications WHERE user_id=? ORDER BY id',[user])).map(r=>r.kind);
  const app=express();
  const next=(_req,_res,n)=>n();
  app.use(express.json(),require('../src/routes/alertRules')(db,(req,res,n)=>{
    req.user={id:Number(req.headers.actor)};
    if(!req.user.id) return res.sendStatus(401);
    n();
  },next));
  const server=app.listen(0,'127.0.0.1');
  await require('events').once(server,'listening');
  const call=(actor,method='GET',body,id='')=>fetch('http://127.0.0.1:'+server.address().port+'/'+id,
    {method,headers:{actor,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const add=(actor,kind,value)=>call(actor,'POST',{kind,value});
  try {
    for(const id of [1,2,3,4]) await exec('INSERT INTO users (id,name,email,password,role) VALUES (?,?,?,?,?)',
      [id,'Fixture','test'+id+'@example.invalid','disabled',id===1?'seller':'buyer']);
    assert.equal((await call(0)).status,401);
    assert.equal((await add(1,'follow',1)).status,422);
    assert.equal((await add(2,'search',{search:'x',section:'private'})).status,422);
    assert.equal((await add(2,'follow',1)).status,201);
    assert.equal((await add(2,'follow',1)).status,200);
    const follower=(await (await call(2)).json()).rules[0];
    await call(3,'DELETE',undefined,follower.id);
    assert.equal((await (await call(2)).json()).rules.length,1);
    assert.equal((await add(2,'search',{search:'camera'})).status,201);
    assert.equal((await add(3,'search',{search:'تصوير',section:'courses'})).status,201);
    for(const kind of ['price','stock']) await add(2,kind);
    await exec("INSERT INTO saved_product_searches(user_id,filters,filter_signature) VALUES (2,?,'camera')",
      [JSON.stringify({section:'products',search:'camera',minPriceMinor:null,maxPriceMinor:null,minRating:null})]);
    await exec("INSERT INTO products (title,price,stock,seller_id) VALUES ('Camera',50,2,1)");
    await flush();
    assert.equal((await all(db,'SELECT product_id FROM saved_product_search_notifications')).length,1);
    assert.deepEqual(await kinds(2),['smart.search']);
    await exec("INSERT INTO favorites(user_id,item_id,item_type) VALUES (2,1,'product'),(3,1,'product')");
    await exec('UPDATE products SET price=40 WHERE id=1');
    await exec('UPDATE products SET price=50 WHERE id=1');
    await flush();
    assert.equal((await kinds(2)).length,1);
    await exec('UPDATE products SET price=45 WHERE id=1');
    await exec('UPDATE products SET price=43 WHERE id=1');
    await exec('UPDATE products SET stock=0 WHERE id=1');
    await exec('UPDATE products SET stock=1 WHERE id=1');
    await Promise.all([flush(),flush()]);
    assert.deepEqual(await kinds(2),['smart.search','smart.price','smart.stock']);
    assert.deepEqual(await kinds(3),[]);
    await exec("INSERT INTO courses(title,price,instructor_id) VALUES('Photography',90,1)");
    await exec("INSERT INTO services(title,price,provider_id) VALUES('Design',15,1)");
    await flush();
    assert.deepEqual(await kinds(3),['smart.search']);
    assert.equal((await kinds(2)).at(-1),'smart.follow');
    await add(2,'muteFollow');
    await add(2,'muteSearch');
    await add(1,'findit');
    await add(4,'findit');
    const before=await kinds(2);
    await exec(`INSERT INTO findit_requests(request_number,buyer_id,title,description,category,city,expires_at)
      VALUES ('R1',4,'Camera Alpha','Test','Phones & Electronics','Nador','2099-01-01')`);
    await exec("INSERT INTO products(title,price,stock,seller_id) VALUES ('Camera Alpha',100,1,1)");
    await flush();
    assert.deepEqual(await kinds(1),['smart.seller']);
    assert.deepEqual(await kinds(4),['smart.buyer']);
    assert.deepEqual(await kinds(2),before);
    await assert.rejects(withTransaction(db,async tx=>{
      await run(tx,"INSERT INTO courses(title,price,instructor_id) VALUES('Camera',10,1)");
      throw Error('rollback');
    }),/rollback/);
    assert.equal((await all(db,'SELECT id FROM alert_events')).length,0);
    await exec("INSERT INTO courses(title,price,instructor_id,status) VALUES('Camera',1,1,'draft')");
    await flush();
    assert.deepEqual(await kinds(3),['smart.search']);
    for(let i=0;i<9;i++) await exec("INSERT INTO courses(title,price,instructor_id) VALUES('Camera',10,1)");
    await flush();
    assert.equal((await kinds(3)).length,8);
    console.log('Smart alert HTTP, matching, rollback, ownership and deduplication tests passed.');
  } finally {server.close();}
}

module.exports = exercise;
if (require.main === module) {
  process.env.NODE_ENV='test';
  process.env.DATABASE_ENGINE='sqlite';
  process.env.DATABASE_PATH=require('path').join(require('os').tmpdir(),'rk-alert-'+require('crypto').randomUUID()+'.db');
  const db=require('../src/config/database');
  db.ready.then(()=>exercise(db)).catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>db.close());
}

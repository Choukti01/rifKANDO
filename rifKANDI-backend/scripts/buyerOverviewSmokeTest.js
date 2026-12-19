const assert=require('node:assert/strict');
process.env.NODE_ENV='test';
process.env.DATABASE_ENGINE='sqlite';
process.env.DATABASE_PATH=require('path').join(require('os').tmpdir(),'buyer-'+require('crypto').randomUUID()+'.db');
const db=require('../src/config/database');
const {run}=require('../src/services/bookingProtocolService');
const handler=require('../src/routes/buyerOverview');
async function test(){
  for(const id of [1,2,3]) await run(db,"INSERT INTO users(id,name,email,password,role) VALUES (?,'Test',?,'disabled','seller')",[id,id+'@example.invalid']);
  await run(db,"INSERT INTO courses(id,title,instructor_id,price,status) VALUES(1,'Test',1,100,'published')");
  await run(db,'INSERT INTO enrollments(user_id,course_id) VALUES(2,1),(3,1)');
  await run(db,"INSERT INTO course_bank_transfers(purchase_number,course_id,buyer_id,instructor_id,amount_minor,commission_minor,instructor_payout_minor,payment_status) VALUES('TEST',1,2,1,10000,500,9500,'verified')");
  await run(db,"INSERT INTO messages(sender_id,receiver_id,message) VALUES (1,2,'private words')");
  async function read(id,page=1,enabled=true){
    let result;
    await handler(db,()=>({courses:enabled,services:enabled}))({user:{id},query:{page,user_id:2}},{
      set:(k,v)=>assert.match(v,/no-store/),json:value=>result=value,sendStatus:status=>result=status});
    return result;
  }
  const buyer=await read(2);
  assert.equal(buyer.counts.unread,1);
  assert.equal(buyer.library.length,1);
  assert(!JSON.stringify(buyer).includes('private words'));
  assert.equal((await read(3)).counts.unread,0);
  assert.equal((await read(3)).library.length,0);
  assert.equal((await read(2,1,false)).library.length,0);
  assert.equal(await read(2,-1),400);
  console.log('Buyer overview isolation and access passed');
}
db.ready.then(test).catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>db.close());

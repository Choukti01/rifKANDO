const assert = require('node:assert/strict');
const sqlite = require('sqlite3');
const { buildQuery } = require('../src/routes/marketplaceSearch');
const db = new sqlite.Database(':memory:');
const seed = sql => new Promise((ok,fail)=>db.exec(sql,e=>e?fail(e):ok()));
const flags={services:true,courses:true};
const query = (opts={},features=flags) => {
  const {sql,args}=buildQuery({search:'camera',...opts},'sqlite',features);
  return new Promise((ok,fail)=>db.all(sql,args,(e,rows)=>e?fail(e):ok(rows)));
};
async function run(){
  await seed(`
    CREATE TABLE users(id,city,marketplace_status);
    INSERT INTO users VALUES(1,'Nador','active'),(2,'Paris','blocked'),(3,'Fes','active');
    CREATE TABLE products(id,seller_id,title,image,price,origin_city,description,category,rating,created_at,status,marketplace_section);
    INSERT INTO products VALUES
      (1,1,'Camera',NULL,500,'','',NULL,5,1,'published','products'),
      (2,1,'Miel',NULL,20,'','Camera',NULL,5,1,'published','mida'),
      (3,1,'Camera',NULL,1,'','',NULL,5,1,'draft','products'),
      (4,2,'Camera',NULL,1,'','',NULL,5,1,'published','products'),
      (5,3,'Camera',NULL,1,'','',NULL,5,1,'published','products');
    CREATE TABLE cod_fulfillments(seller_id,commission_payment_status,commission_due_at);
    INSERT INTO cod_fulfillments VALUES(3,'due','2020-01-01');
    CREATE TABLE services(id,provider_id,title,image,price,description,category,rating,created_at,status);
    INSERT INTO services VALUES(1,1,'Photographe',NULL,200,'','',4,2,'published');
    CREATE TABLE courses(id,instructor_id,title,image,price,description,category,rating,created_at,status);
    INSERT INTO courses VALUES(1,1,'تصوير',NULL,100,'','',4,3,'published');
    CREATE TABLE findit_requests(id,buyer_id,title,budget_max,city,description,category,created_at,status);
    INSERT INTO findit_requests VALUES(1,1,'Caméra',0,'Nador','','',1,'active'),(2,1,'Camera',1,'Nador','','',1,'cancelled');
    CREATE TABLE findit_request_media(id,request_id,display_order,media_url);
  `);
  const rows=await query();
  assert.equal(rows.length,5);
  assert.deepEqual(rows.slice(0,2).map(row=>row.title).sort(),['Camera','Caméra']);
  assert.equal((await query({search:'camrea',city:'الناظور'})).length,5);
  assert.equal((await query({search:'كاميرا',maxPrice:'150'})).length,2);
  assert.equal((await query({search:'عسل'}))[0].section,'mida');
  assert.equal((await query({},{})).length,3);
  assert.equal((await query({page:'2'}))[0].total,5);
  assert.equal((await query({search:'%'}))[0].total,0);
  assert.equal((await query({section:'findit'}))[0].amount,null);
  assert.equal(buildQuery({search:'a',sortBy:'constructor'},'postgres',flags),null);
  assert.equal(buildQuery({search:'a',minPrice:'50',maxPrice:'1'},'postgres',flags),null);
  console.log('Marketplace search checks passed');
}
run().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>db.close());

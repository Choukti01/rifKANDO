const assert = require('node:assert/strict');
const express = require('express');
const sqlite = require('sqlite3');
const { prepareRunStatement } = require('../src/config/postgresDatabase');
const routes = require('../src/routes/growthRoutes');
const db = new sqlite.Database(':memory:');
const seed = sql => new Promise((resolve,reject) => db.exec(sql, err => err ? reject(err) : resolve()));
async function run() {
  assert.doesNotMatch(prepareRunStatement('INSERT INTO seller_growth_daily (seller_id) VALUES (?)'), /RETURNING id/i);
  await seed(`
    CREATE TABLE users(id INTEGER PRIMARY KEY, role, seller_type, marketplace_status);
    INSERT INTO users VALUES(1,'seller','product','active'),(2,'seller','product','active');
    CREATE TABLE products(id,seller_id,title,description,image,stock,marketplace_section,status);
    INSERT INTO products VALUES(1,1,'Oil','','',0,'mida','published'),(2,2,'Private','','',3,'products','published'),(3,1,'Hidden','','',1,'products','draft');
    CREATE TABLE courses(id,instructor_id,title,description,image,status);
    INSERT INTO courses VALUES(1,1,'Lessons','','','published');
    CREATE TABLE services(id,provider_id,title,description,image,status);
    INSERT INTO services VALUES(1,1,'Design','','','published');
    CREATE TABLE cod_fulfillments(order_id,seller_id,source,status,created_at);
    INSERT INTO cod_fulfillments VALUES(1,1,'product','delivered',CURRENT_TIMESTAMP),(2,1,'product','cancelled',CURRENT_TIMESTAMP),(3,1,'product','delivered','2000-01-01');
    CREATE TABLE order_items(order_id,product_id);
    INSERT INTO order_items VALUES(1,1),(1,1),(2,1),(3,1);
    CREATE TABLE service_orders(service_id,provider_id,status,created_at);
    INSERT INTO service_orders VALUES(1,1,'completed',CURRENT_TIMESTAMP);
    CREATE TABLE course_bank_transfers(course_id,instructor_id,payment_status,created_at);
    INSERT INTO course_bank_transfers VALUES(1,1,'submitted',CURRENT_TIMESTAMP);
    CREATE TABLE findit_requests(id,buyer_id,category,status);
    INSERT INTO findit_requests VALUES(1,1,'mine','active'),(2,2,'food','active'),(3,2,'closed','cancelled'),(4,2,'answered','active');
    CREATE TABLE findit_offers(request_id,seller_id);
    INSERT INTO findit_offers VALUES(4,1);
  `);
  await seed(require('fs').readFileSync(require.resolve('../migrations/postgres/040_seller_growth.sql'),'utf8'));
  const app = express();
  app.use(express.json(), routes({ db, protect(req,res,next) {
    req.user = { id:Number(req.headers.actor) };
    return req.user.id ? next() : res.sendStatus(401);
  }, requireSeller:(req,res,next)=>req.user.id === 3 ? res.sendStatus(403) : next(),
  createRateLimiter:()=> (req,res,next)=>next() }));
  const server = app.listen(0,'127.0.0.1');
  await require('events').once(server,'listening');
  const url = 'http://127.0.0.1:' + server.address().port;
  const report = actor => fetch(url+'/seller/growth?seller_id=2',{ headers:{actor} });
  const visit = (actor,kind,id=1) => fetch(url+'/growth/visit',{method:'POST',headers:{actor,'content-type':'application/json'},body:JSON.stringify({kind,id})});
  try {
    assert.equal((await report(0)).status,401);
    assert.equal((await report(3)).status,403);
    assert.equal((await visit(2,'constructor')).status,400);
    for (const args of [[1,'profile'],[2,'profile'],[2,'product'],[2,'product'],[2,'product',3],[2,'service']]) {
      assert.equal((await visit(...args)).status,204);
    }
    const response = await report(1);
    assert.equal(response.status,200);
    const {profile,listings,demand} = await response.json();
    assert.equal(profile,1);
    assert.equal(listings.length,3);
    assert.equal(listings[0].action,'out');
    assert.deepEqual(listings.map(row=>[row.kind,row.views,row.wins,row.attempts]),[
      ['product',2,1,2],['service',1,1,1],['course',0,0,1]]);
    assert.deepEqual(demand,[{category:'food',requests:1}]);
    assert.equal((await (await report(2)).json()).listings.length,1);
    console.log('Seller growth HTTP tests passed');
  } finally { server.close(); }
}
run().catch(error => { console.error(error); process.exitCode=1; }).finally(()=>db.close());

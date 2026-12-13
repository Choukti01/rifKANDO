const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const bcrypt = require('bcryptjs');

const testDirectory = path.join(os.tmpdir(), `rifkando-findit-${crypto.randomUUID()}`);
process.env.NODE_ENV = 'test';
if (process.env.FINDIT_TEST_DATABASE_URL) {
  const url = new URL(process.env.FINDIT_TEST_DATABASE_URL);
  assert.equal(url.hostname, '127.0.0.1', 'PostgreSQL tests require a disposable loopback database');
  assert.equal(url.pathname, '/findit_retry_test');
  assert.equal(url.search, '');
  process.env.DATABASE_ENGINE = 'postgres';
  process.env.DATABASE_URL = url.href;
  process.env.POSTGRES_SSL = 'false';
} else {
  process.env.DATABASE_ENGINE = 'sqlite';
  process.env.DATABASE_PATH = path.join(testDirectory, 'rifkando.db');
}
process.env.UPLOADS_DIR = path.join(testDirectory, 'uploads');
process.env.OBJECT_STORAGE_DRIVER = 'local';
process.env.JWT_SECRET = 'test-jwt-secret-that-is-long-enough-for-findit-tests';
process.env.SESSION_SECRET = 'test-session-secret-that-is-long-enough-for-findit-tests';
process.env.AUDIT_LOG_SECRET = 'test-audit-secret-that-is-long-enough-for-findit-tests';
process.env.CLIENT_URL = 'https://www.rifkando.test';
process.env.BACKEND_URL = 'https://api.rifkando.test';
process.env.FEATURE_FLAGS = 'checkout=true,cmi_payments=false,wallet_payments=false,digital_downloads=false,courses=false,services=false,digital=false';
process.env.COD_RECONCILIATION_ALLOWED_EMAILS = 'finance@example.test';
fsSync.mkdirSync(testDirectory, { recursive: true });

const db = require('../src/config/database');
const app = require('../src/app');
const { establishTestSessionForEmail } = require('./helpers/testSession');

const runStatement = (sql, params = []) => new Promise((resolve, reject) => {
  db.run(sql, params, function onComplete(error) {
    if (error) reject(error);
    else resolve({ lastID: this.lastID, changes: this.changes });
  });
});
const getRow = (sql, params = []) => new Promise((resolve, reject) => db.get(sql, params, (error, row) => (error ? reject(error) : resolve(row))));
const closeDatabase = () => new Promise((resolve, reject) => db.close((error) => (error ? reject(error) : resolve())));
const startServer = () => new Promise((resolve) => { const server = app.listen(0, '127.0.0.1', () => resolve(server)); });
const stopServer = (server) => new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
const cookiesFrom = (response) => (typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [response.headers.get('set-cookie')].filter(Boolean)).map((value) => value.split(';')[0]);
const request = (port, pathname, { method = 'GET', cookies = [], csrfToken, body, headers = {} } = {}) => {
  const requestHeaders = { Origin: 'https://www.rifkando.test', ...headers };
  if (cookies.length) requestHeaders.Cookie = cookies.join('; ');
  if (csrfToken) requestHeaders['X-CSRF-Token'] = csrfToken;
  if (body !== undefined) requestHeaders['Content-Type'] = 'application/json';
  return fetch(`http://127.0.0.1:${port}${pathname}`, { method, headers: requestHeaders, body: body === undefined ? undefined : JSON.stringify(body) })
    .catch(error => { throw new Error(`${method} ${pathname} failed: ${error.cause?.code || error.message}`, { cause: error }); });
};
const login = async (_port, email, _password) => establishTestSessionForEmail(db, email);

const shippingAddress = {
  fullName: 'FINDit Buyer', email: 'buyer@example.test', phone: '+212600000000',
  address: '12 Test Street', city: 'Tangier', postalCode: '90000',
};

async function run() {
  await db.ready;
  const password = 'correct horse battery staple';
  const hash = await bcrypt.hash(password, 12);
  await runStatement("INSERT INTO users (name, email, password, role, is_verified) VALUES (?, ?, ?, 'buyer', TRUE)", ['FINDit Buyer', 'buyer@example.test', hash]);
  await runStatement("INSERT INTO users (name, email, password, role, is_verified) VALUES (?, ?, ?, 'buyer', TRUE)", ['Other Buyer', 'other-buyer@example.test', hash]);
  const seller = await runStatement("INSERT INTO users (name, email, password, role, is_verified) VALUES (?, ?, ?, 'seller', TRUE)", ['Parts Seller', 'seller@example.test', hash]);
  const listing = await runStatement("INSERT INTO products (title, price, seller_id, stock, status) VALUES (?, ?, ?, 1, 'published')", ['Original headlight', 2000, seller.lastID]);
  await runStatement("INSERT INTO users (name, email, password, role, is_verified) VALUES (?, ?, ?, 'seller', TRUE)", ['Other Seller', 'other-seller@example.test', hash]);
  await runStatement("INSERT INTO users (name, email, password, role, is_verified) VALUES (?, ?, ?, 'finance', TRUE)", ['Finance Operator', 'finance@example.test', hash]);
  await runStatement("INSERT INTO users (name, email, password, role, is_verified) VALUES (?, ?, ?, 'operations', TRUE)", ['COD Operator', 'operations@example.test', hash]);
  const server = await startServer();
  const port = server.address().port;
  try {
    assert.equal((await request(port, '/ready')).status, 200, 'readiness can query marketplace tables');
    const buyerSession = await login(port, 'buyer@example.test', password);
    const otherBuyerSession = await login(port, 'other-buyer@example.test', password);
    const sellerSession = await login(port, 'seller@example.test', password);
    const otherSellerSession = await login(port, 'other-seller@example.test', password);
    const financeSession = await login(port, 'finance@example.test', password);
    const operationsSession = await login(port, 'operations@example.test', password);

    assert.equal((await request(port, '/api/seller/findit/matches')).status, 401);
    assert.equal((await request(port, '/api/seller/findit/matches', { cookies: buyerSession.cookies })).status, 403);
    const publishedProduct = await request(port, '/api/products', {
      method: 'POST', cookies: sellerSession.cookies, csrfToken: sellerSession.csrfToken,
      body: { title: 'HP laptop portable', description: 'A laptop suitable for everyday work.', price: 1000,
        stock: 1, category: 'electronics', condition: 'new', origin_city: 'Tangier',
        media: [{ type: 'image', url: '/uploads/media/findit-cover.jpg' }] },
    });
    assert.equal(publishedProduct.status, 200, 'the listing and cover are published together');
    const matchingProduct = { lastID: (await publishedProduct.json()).product.id };
    for (const [title, description, section, channel, city] of [
      ['Huile d’olive', 'Pressée à froid, lot 10%.', 'mida', 'market', 'Nador'],
      ['زَيْت الزَّيْتُون', 'منتج محلي من التعاونية', 'mida', 'market', 'الناظور'],
      ['ÉTAGÈRE en bois', 'Fabriquée à la main.', 'products', null, 'Driouch'],
      ['Rangement', 'Étagère en bois vendue avec son support.', 'products', null, 'الدريوش'],
    ]) {
      await runStatement(`INSERT INTO products
        (title, description, seller_id, price, price_minor, stock, status, condition, marketplace_section, food_channel, origin_city)
        VALUES (?, ?, ?, 100, 10000, 1, 'published', 'new', ?, ?, ?)`, [title, description, seller.lastID, section, channel, city]);
    }
    const catalog = async (path, filters, key) => {
      const response = await request(port, `${path}?${new URLSearchParams(filters)}`);
      const result = await response.json();
      assert.equal(response.status, 200, JSON.stringify(result));
      assert.ok(Array.isArray(result[key]));
      return result;
    };
    const arabic = await catalog('/api/products', { section: 'mida', food_channel: 'market', search: 'الزيتون زيت', city: 'Nador' }, 'products');
    assert.deepEqual(arabic.products.map(item => item.title), ['زَيْت الزَّيْتُون']);
    const french = await catalog('/api/products', { section: 'mida', food_channel: 'market', search: "HUILE D'OLIVE pressee", city: 'الناظور' }, 'products');
    assert.deepEqual(french.products.map(item => item.title), ['Huile d’olive']);
    const literalWildcard = await catalog('/api/products', { section: 'mida', search: '%' }, 'products');
    assert.deepEqual(literalWildcard.products.map(item => item.title), ['Huile d’olive']);
    const firstPage = await catalog('/api/products', { search: 'etagere en bois', city: 'الدريوش', sortBy: 'relevance', limit: '1' }, 'products');
    assert.deepEqual(firstPage.products.map(item => item.title), ['ÉTAGÈRE en bois']);
    assert.equal(Number(firstPage.pagination.total), 2);
    const secondPage = await catalog('/api/products', { search: 'etagere en bois', city: 'الدريوش', sortBy: 'relevance', limit: '1', page: '2' }, 'products');
    assert.deepEqual(secondPage.products.map(item => item.title), ['Rangement']);
    const matchingRequestResponse = await request(port, '/api/findit/requests', {
      method: 'POST', cookies: buyerSession.cookies, csrfToken: buyerSession.csrfToken,
      body: { title: 'HP laptop portable', description: 'Looking for a laptop for everyday work.', category: 'Phones & Electronics', city: 'Tangier', preferred_condition: 'new', budget_max: 1500 },
    });
    assert.equal(matchingRequestResponse.status, 201);
    const matchingRequest = (await matchingRequestResponse.json()).request;
    const frenchRequest = await request(port, '/api/findit/requests', {
      method: 'POST', cookies: buyerSession.cookies, csrfToken: buyerSession.csrfToken,
      body: { title: 'Étagère d’occasion', description: 'Je cherche une étagère en bon état.',
        category: 'Home & Appliances', city: 'Tanger', preferred_condition: 'used', budget_max: 250 },
    });
    assert.equal(frenchRequest.status, 201);
    const requestSearch = await catalog('/api/findit/requests', { search: "ETAGERE d'occasion", city: 'طنجة', category: 'Home & Appliances' }, 'requests');
    assert.deepEqual(requestSearch.requests.map(item => item.title), ['Étagère d’occasion']);
    const foodRequest = await request(port, '/api/findit/requests', {
      method: 'POST', cookies: buyerSession.cookies, csrfToken: buyerSession.csrfToken,
      body: { title: 'Huile d’olive', description: 'Je cherche de l’huile d’olive locale.',
        category: 'Food & Local Products', city: 'Nador', preferred_condition: 'any', budget_max: 150 },
    });
    assert.equal(foodRequest.status, 201);
    const foodRequestId = (await foodRequest.json()).request.id;
    const suggested = await request(port, '/api/seller/findit/matches', { cookies: sellerSession.cookies });
    assert.equal(suggested.status, 200);
    assert.equal(suggested.headers.get('cache-control'), 'no-store');
    const { matches } = await suggested.json();
    const suggestion = matches.find(m => m.request.id === matchingRequest.id);
    assert.equal(suggestion.product.id, matchingProduct.lastID);
    assert.equal(suggestion.request.buyer_id, undefined, 'suggestions do not expose buyer identity');
    const foodMatch = matches.find(m => m.request.id === foodRequestId);
    assert.equal(foodMatch.product.marketplace_section, 'mida');
    assert.equal((await getRow('SELECT stock FROM products WHERE id = ?', [foodMatch.product.id])).stock, 1, 'suggesting food never reserves stock');
    const foodLinkedOffer = await request(port, `/api/findit/requests/${foodRequestId}/offers`, {
      method: 'POST', cookies: sellerSession.cookies, csrfToken: sellerSession.csrfToken,
      body: { title: 'Huile d’olive', description: 'Une bouteille d’huile d’olive locale.', price: 100, condition: 'new', product_id: foodMatch.product.id },
    });
    assert.equal(foodLinkedOffer.status, 422, 'Food Market requests do not allow any linked inventory yet');
    assert.equal((await getRow('SELECT stock FROM products WHERE id = ?', [matchingProduct.lastID])).stock, 1);
    const foreignMatches = await request(port, '/api/seller/findit/matches', { cookies: otherSellerSession.cookies });
    assert.deepEqual((await foreignMatches.json()).matches, [], 'sellers never receive another seller’s inventory');
    const matchingOffer = await request(port, `/api/findit/requests/${matchingRequest.id}/offers`, {
      method: 'POST', cookies: sellerSession.cookies, csrfToken: sellerSession.csrfToken,
      body: { title: 'HP laptop portable', description: 'A laptop suitable for everyday work.', price: 1000, condition: 'new', product_id: matchingProduct.lastID },
    });
    assert.equal(matchingOffer.status, 201);
    const buyerOffers = await request(port, '/api/findit/my-requests', { cookies: buyerSession.cookies });
    assert.equal(buyerOffers.headers.get('cache-control'), 'private, no-store');
    const withOffer = (await buyerOffers.json()).requests.find(r => r.id === matchingRequest.id);
    assert.equal(withOffer.offers[0].listing_city, 'Tangier');
    assert.equal(withOffer.offers[0].seller.email, undefined);
    const afterOffer = await request(port, '/api/seller/findit/matches', { cookies: sellerSession.cookies });
    assert.equal((await afterOffer.json()).matches.some(m => m.request.id === matchingRequest.id), false, 'existing offers are not suggested again');

    const scarce = await runStatement("INSERT INTO products (title, price, seller_id, stock, status) VALUES (?, ?, ?, 1, 'published')", ['Scarce car part', 1000, seller.lastID]);
    const competition = [];
    for (const session of [buyerSession, otherBuyerSession]) {
      const created = await request(port, '/api/findit/requests', {
        method: 'POST', cookies: session.cookies, csrfToken: session.csrfToken,
        body: { title: 'Need a scarce car part', description: 'Looking for a replacement part in good condition.', category: 'Auto & Parts', city: 'Tangier', preferred_condition: 'used', budget_max: 2500 },
      });
      assert.equal(created.status, 201);
      const id = (await created.json()).request.id;
      const offered = await request(port, `/api/findit/requests/${id}/offers`, {
        method: 'POST', cookies: sellerSession.cookies, csrfToken: sellerSession.csrfToken,
        body: { title: 'Scarce car part', description: 'A suitable replacement part in good condition.', price: 1000, condition: 'used', product_id: scarce.lastID },
      });
      assert.equal(offered.status, 201);
      competition.push({ session, offerId: (await offered.json()).offer.id });
    }
    const competing = await Promise.all(competition.map(({ session, offerId }, index) => request(port, `/api/findit/offers/${offerId}/checkout`, {
      method: 'POST', cookies: session.cookies, csrfToken: session.csrfToken,
      headers: { 'Idempotency-Key': `findit-competing-checkout-${index}` }, body: { shippingAddress, notes: '' },
    })));
    assert.deepEqual(competing.map(r => r.status).sort(), [201, 409], 'only one buyer can reserve the last item');
    assert.equal((await getRow('SELECT stock FROM products WHERE id = ?', [scarce.lastID])).stock, 0);
    const winningOrder = (await competing.find(r => r.status === 201).json()).order;
    const returnFulfillment = await getRow('SELECT id FROM cod_fulfillments WHERE order_id = ?', [winningOrder.id]);
    const operationsUser = await getRow("SELECT id FROM users WHERE email = 'operations@example.test'");
    const financeUser = await getRow("SELECT id FROM users WHERE email = 'finance@example.test'");
    const cod = require('../src/services/codFulfillmentService');
    await cod.sellerAction({ fulfillmentId: returnFulfillment.id, sellerId: seller.lastID, action: 'confirm' });
    await cod.sellerAction({ fulfillmentId: returnFulfillment.id, sellerId: seller.lastID, action: 'request_handoff' });
    await cod.quoteDeliveryFee({ fulfillmentId: returnFulfillment.id, operationsUserId: operationsUser.id, deliveryFee: 50, deliveryDeadline: new Date(Date.now() + 86400000).toISOString() });
    await cod.confirmDeliveryPartnerPickup({ fulfillmentId: returnFulfillment.id, operationsUserId: operationsUser.id, carrierName: 'Test', trackingNumber: 'TEST-RETURN-FINDIT' });
    const deleteShipped = await request(port, `/api/products/${scarce.lastID}`, {
      method: 'DELETE', cookies: sellerSession.cookies, csrfToken: sellerSession.csrfToken,
    });
    assert.equal(deleteShipped.status, 409, 'a linked listing cannot be deleted while its parcel is in transit');
    await cod.reportDeliveryOutcome({ fulfillmentId: returnFulfillment.id, operationsUserId: operationsUser.id, outcome: 'refused', note: 'Buyer refused.' });
    const sellerQueue = await request(port, '/api/seller/orders', { cookies: sellerSession.cookies });
    assert.equal(sellerQueue.status, 200);
    assert.equal(sellerQueue.headers.get('cache-control'), 'private, no-store');
    const reportedParcel = (await sellerQueue.json()).orders.find(row => Number(row.fulfillment_id) === Number(returnFulfillment.id));
    assert.equal(reportedParcel.fulfillment_status, 'shipped', 'a report does not finalize fulfillment');
    assert.equal(reportedParcel.delivery_report_outcome, 'refused', 'seller queue can show that the report is awaiting review');
    await cod.recordException({ fulfillmentId: returnFulfillment.id, financeUserId: financeUser.id, status: 'refused', note: 'Verified refusal.' });
    assert.equal((await getRow('SELECT stock FROM products WHERE id = ?', [scarce.lastID])).stock, 0, 'refusal alone does not restore stock');
    await cod.recordException({ fulfillmentId: returnFulfillment.id, financeUserId: financeUser.id, status: 'returned', note: 'Returned to seller.' });
    await assert.rejects(() => cod.recordException({ fulfillmentId: returnFulfillment.id, financeUserId: financeUser.id, status: 'returned', note: 'Repeated return.' }));
    assert.equal((await getRow('SELECT stock FROM products WHERE id = ?', [scarce.lastID])).stock, 1, 'return restores stock exactly once');

    const otherProduct = await runStatement("INSERT INTO products (title, price, seller_id, stock, status) VALUES (?, ?, ?, 1, 'published')", ['Second headlight', 1000, seller.lastID]);
    const secondRequestResponse = await request(port, '/api/findit/requests', {
      method: 'POST', cookies: otherBuyerSession.cookies, csrfToken: otherBuyerSession.csrfToken,
      body: { title: 'Second headlight for a car', description: 'Looking for a replacement headlight in good condition.', category: 'Auto & Parts', city: 'Tangier', preferred_condition: 'used', budget_max: 2500 },
    });
    assert.equal(secondRequestResponse.status, 201);
    const secondRequest = (await secondRequestResponse.json()).request;
    const offerBody = { title: 'Second headlight', description: 'A suitable replacement headlight in good condition.', price: 1000, condition: 'used', product_id: otherProduct.lastID };
    const wrongOwner = await request(port, `/api/findit/requests/${secondRequest.id}/offers`, {
      method: 'POST', cookies: otherSellerSession.cookies, csrfToken: otherSellerSession.csrfToken, body: offerBody,
    });
    assert.equal(wrongOwner.status, 404, 'seller cannot link another seller’s listing');
    const linkedOffer = await request(port, `/api/findit/requests/${secondRequest.id}/offers`, {
      method: 'POST', cookies: sellerSession.cookies, csrfToken: sellerSession.csrfToken, body: offerBody,
    });
    assert.equal(linkedOffer.status, 201);
    const linkedOfferId = (await linkedOffer.json()).offer.id;
    const acceptLinked = await request(port, `/api/findit/offers/${linkedOfferId}/checkout`, {
      method: 'POST', cookies: otherBuyerSession.cookies, csrfToken: otherBuyerSession.csrfToken,
      headers: { 'Idempotency-Key': 'findit-linked-cancel-test' }, body: { shippingAddress, notes: '' },
    });
    assert.equal(acceptLinked.status, 201);
    const linkedOrder = (await acceptLinked.json()).order;
    assert.equal((await getRow('SELECT stock FROM products WHERE id = ?', [otherProduct.lastID])).stock, 0);
    const cancelLinked = await request(port, `/api/orders/${linkedOrder.id}/cancel`, {
      method: 'POST', cookies: otherBuyerSession.cookies, csrfToken: otherBuyerSession.csrfToken,
    });
    assert.equal(cancelLinked.status, 200);
    assert.equal((await getRow('SELECT stock FROM products WHERE id = ?', [otherProduct.lastID])).stock, 1, 'cancellation restores one unit');
    await request(port, `/api/orders/${linkedOrder.id}/cancel`, {
      method: 'POST', cookies: otherBuyerSession.cookies, csrfToken: otherBuyerSession.csrfToken,
    });
    assert.equal((await getRow('SELECT stock FROM products WHERE id = ?', [otherProduct.lastID])).stock, 1, 'repeat cancellation does not duplicate stock');
    const deleteCancelled = await request(port, `/api/products/${otherProduct.lastID}`, {
      method: 'DELETE', cookies: sellerSession.cookies, csrfToken: sellerSession.csrfToken,
    });
    assert.equal(deleteCancelled.status, 200);
    assert.equal((await deleteCancelled.json()).archived, true, 'completed order history keeps the listing archived');

    const create = await request(port, '/api/findit/requests', {
      method: 'POST', cookies: buyerSession.cookies, csrfToken: buyerSession.csrfToken,
      body: {
        title: 'Front headlight for 2016 Dacia Logan',
        description: 'I need the left front headlight for a 2016 Dacia Logan in good condition.',
        category: 'Auto & Parts', city: 'Tangier', preferred_condition: 'used', budget_max: 2500.15,
        media: [{ url: '/uploads/findit-reference-images/test-reference.jpg', type: 'image' }],
      },
    });
    assert.equal(create.status, 201, 'buyer can create an independent FINDit request');
    const requestPayload = await create.json();
    const finditRequest = requestPayload.request;
    assert.equal(finditRequest.is_permanent, true, 'FINDit requests remain open until the buyer closes one');
    assert.equal(finditRequest.expires_at, null, 'the public FINDit contract no longer exposes an expiry deadline');

    const publicCatalog = await request(port, '/api/findit/requests');
    assert.equal(publicCatalog.status, 200);
    const publicRequest = (await publicCatalog.json()).requests.find((item) => item.id === finditRequest.id);
    assert.ok(publicRequest, 'new request is visible in the FINDit board');
    assert.equal(publicRequest.buyer_id, undefined, 'public FINDit board must not disclose buyer identity');
    assert.equal(publicRequest.email, undefined, 'public FINDit board must not disclose buyer email');
    assert.equal(publicRequest.phone, undefined, 'public FINDit board must not disclose buyer phone');

    const filteredCatalog = await request(port, '/api/findit/requests?search=Dacia&category=Auto%20%26%20Parts&city=tangier&sortBy=offers');
    assert.equal(filteredCatalog.status, 200, 'public FINDit board accepts bounded discovery filters');
    assert.equal((await filteredCatalog.json()).requests.length, 1, 'FINDit filters return matching city, category, and search results');

    const offerCreate = await request(port, `/api/findit/requests/${finditRequest.id}/offers`, {
      method: 'POST', cookies: sellerSession.cookies, csrfToken: sellerSession.csrfToken,
      body: {
        title: 'Compatible original left headlight',
        description: 'Original compatible part, inspected and ready to ship from Tangier.',
        price: 2000, condition: 'used', product_id: listing.lastID,
      },
    });
    assert.equal(offerCreate.status, 201, 'seller can send a private FINDit solution');
    const offer = (await offerCreate.json()).offer;
    const duplicateOffer = await request(port, `/api/findit/requests/${finditRequest.id}/offers`, {
      method: 'POST', cookies: sellerSession.cookies, csrfToken: sellerSession.csrfToken,
      body: { title: 'Duplicate', description: 'This duplicate offer must be blocked.', price: 1900, condition: 'used' },
    });
    assert.equal(duplicateOffer.status, 409, 'one seller may have only one active solution per request');

    const buyerDashboard = await request(port, '/api/findit/my-requests', { cookies: buyerSession.cookies });
    const buyerRequest = (await buyerDashboard.json()).requests.find((item) => item.id === finditRequest.id);
    assert.equal(buyerRequest.offers.length, 1, 'buyer sees the seller solution in the private dashboard');
    assert.equal(buyerRequest.offers[0].seller.email, undefined, 'buyer dashboard does not reveal seller email');

    const attackerCheckout = await request(port, `/api/findit/offers/${offer.id}/checkout`, {
      method: 'POST', cookies: otherBuyerSession.cookies, csrfToken: otherBuyerSession.csrfToken,
      headers: { 'Idempotency-Key': 'findit-attacker-checkout-key' }, body: { shippingAddress, notes: '' },
    });
    assert.equal(attackerCheckout.status, 404, 'another buyer cannot accept somebody else\'s FINDit offer');

    const checkoutKey = 'findit-buyer-checkout-key';
    const checkout = await request(port, `/api/findit/offers/${offer.id}/checkout`, {
      method: 'POST', cookies: buyerSession.cookies, csrfToken: buyerSession.csrfToken,
      headers: { 'Idempotency-Key': checkoutKey }, body: { shippingAddress, notes: 'Call before delivery.' },
    });
    assert.equal(checkout.status, 201, 'buyer can accept an offer into a cash-on-delivery order');
    assert.equal((await getRow('SELECT stock FROM products WHERE id = ?', [listing.lastID])).stock, 0, 'linked listing is reserved');
    const order = (await checkout.json()).order;
    assert.equal(order.type, 'findit');
    assert.equal(order.total, 2000, 'delivery is quoted by COD Operations after the order is accepted');

    const replay = await request(port, `/api/findit/offers/${offer.id}/checkout`, {
      method: 'POST', cookies: buyerSession.cookies, csrfToken: buyerSession.csrfToken,
      headers: { 'Idempotency-Key': checkoutKey }, body: { shippingAddress, notes: 'Call before delivery.' },
    });
    assert.equal(replay.status, 200, 'checkout retry is idempotent');
    assert.equal((await replay.json()).order.id, order.id, 'retry returns the original FINDit order');
    assert.equal((await getRow('SELECT stock FROM products WHERE id = ?', [listing.lastID])).stock, 0, 'retry does not reserve twice');

    const financialSnapshot = await getRow('SELECT * FROM findit_orders WHERE order_id = ?', [order.id]);
    assert.equal(financialSnapshot.commission_minor, 10_000, 'FINDit commission must be exactly 5% of the item price');
    assert.equal(financialSnapshot.seller_amount_minor, 190_000, 'seller amount excludes only the 5% FINDit commission');
    const platformSplit = await getRow("SELECT amount_minor FROM payment_splits WHERE order_id = ? AND party_type = 'platform'", [order.id]);
    assert.equal(platformSplit.amount_minor, 10_000, 'platform payment split keeps the 5% commission snapshot');

    const fulfillment = await getRow('SELECT * FROM cod_fulfillments WHERE order_id = ?', [order.id]);
    assert.ok(fulfillment, 'FINDit COD checkout creates an immutable fulfilment record');
    assert.equal(fulfillment.expected_cod_amount_minor, 200_000, 'COD record starts with the item amount before Operations quotes delivery');

    const legacyStatus = await request(port, `/api/orders/${order.id}/status`, {
      method: 'PATCH', cookies: sellerSession.cookies, csrfToken: sellerSession.csrfToken, body: { status: 'processing' },
    });
    assert.equal(legacyStatus.status, 403, 'sellers cannot use the general order status endpoint');
    const unauthorizedAction = await request(port, `/api/seller/cod-fulfillments/${fulfillment.id}`, {
      method: 'PATCH', cookies: otherSellerSession.cookies, csrfToken: otherSellerSession.csrfToken, body: { action: 'confirm' },
    });
    assert.equal(unauthorizedAction.status, 400, 'unrelated sellers cannot fulfil a FINDit order');
    const confirmed = await request(port, `/api/seller/cod-fulfillments/${fulfillment.id}`, {
      method: 'PATCH', cookies: sellerSession.cookies, csrfToken: sellerSession.csrfToken, body: { action: 'confirm' },
    });
    assert.equal(confirmed.status, 200, 'selected FINDit seller can confirm the COD order');
    const handoffRequested = await request(port, `/api/seller/cod-fulfillments/${fulfillment.id}`, {
      method: 'PATCH', cookies: sellerSession.cookies, csrfToken: sellerSession.csrfToken,
      body: { action: 'request_handoff' },
    });
    assert.equal(handoffRequested.status, 200, 'selected FINDit seller can request a Toufiq pickup');
    const quote = await request(port, `/api/operations/cod-fulfillments/${fulfillment.id}/quote-delivery`, {
      method: 'POST', cookies: operationsSession.cookies, csrfToken: operationsSession.csrfToken,
      body: {
        deliveryFee: 50,
        deliveryDeadline: new Date(Date.now() + (3 * 24 * 60 * 60 * 1000)).toISOString(),
        note: 'Quoted from parcel and Tangier destination.',
      },
    });
    assert.equal(quote.status, 200, 'COD Operations can quote the delivery fee after the seller requests pickup');
    const pickup = await request(port, `/api/operations/cod-fulfillments/${fulfillment.id}/confirm-pickup`, {
      method: 'POST', cookies: operationsSession.cookies, csrfToken: operationsSession.csrfToken,
      body: { carrierName: 'Test Carrier', trackingNumber: 'TRACK-FINDIT-1001' },
    });
    assert.equal(pickup.status, 200, 'COD Operations confirms the handoff with the carrier tracking number');
    const delivery = await request(port, `/api/admin/cod-fulfillments/${fulfillment.id}/confirm-delivery`, {
      method: 'POST', cookies: financeSession.cookies, csrfToken: financeSession.csrfToken,
      body: { note: 'Carrier tracking confirmed as delivered.' },
    });
    assert.equal(delivery.status, 200, `finance confirms delivery before commission is payable: ${await delivery.text()}`);
    const dueFulfillment = await getRow('SELECT commission_payment_status, commission_reference FROM cod_fulfillments WHERE id = ?', [fulfillment.id]);
    assert.equal(dueFulfillment.commission_payment_status, 'due');
    assert.ok(dueFulfillment.commission_reference, 'delivery creates an immutable commission reference');
    const payment = await request(port, `/api/seller/cod-fulfillments/${fulfillment.id}/submit-commission`, {
      method: 'POST', cookies: sellerSession.cookies, csrfToken: sellerSession.csrfToken,
      body: { paymentReference: 'ATW-FINDIT-1001', note: 'Sent from Attijari.' },
    });
    assert.equal(payment.status, 200, 'seller can submit a commission transfer reference');
    const verified = await request(port, `/api/admin/cod-fulfillments/${fulfillment.id}/verify-commission`, {
      method: 'POST', cookies: financeSession.cookies, csrfToken: financeSession.csrfToken,
      body: { note: 'Matched with Attijari transaction.' },
    });
    assert.equal(verified.status, 200, 'finance verifies the actual commission transfer');
    const settledFulfillment = await getRow('SELECT settlement_status, commission_payment_status FROM cod_fulfillments WHERE id = ?', [fulfillment.id]);
    assert.equal(settledFulfillment.settlement_status, 'settled');
    assert.equal(settledFulfillment.commission_payment_status, 'paid');
    const sellerWallet = await getRow('SELECT available_balance_minor FROM wallets WHERE user_id = ?', [seller.lastID]);
    assert.equal(sellerWallet?.available_balance_minor ?? 0, 0, 'seller-managed COD never credits a rifKANDO wallet');

    const details = await request(port, `/api/orders/${order.id}`, { cookies: buyerSession.cookies });
    const detailsPayload = await details.json();
    assert.equal(details.status, 200);
    assert.equal(detailsPayload.order.order_type, 'findit');
    assert.equal(detailsPayload.order.items[0].title, 'Compatible original left headlight', 'buyer order page uses the immutable FINDit item snapshot');
    assert.equal(detailsPayload.order.fulfillments[0].tracking_number, 'TRACK-FINDIT-1001', 'buyer can see the carrier tracking number');
    const sellerOrders = await request(port, '/api/seller/orders', { cookies: sellerSession.cookies });
    assert.equal((await sellerOrders.json()).orders.some((item) => item.order_id === order.id && item.fulfillment_source === 'findit'), true, 'seller dashboard includes FINDit orders');
    const bookingEndpoint = await request(port, '/api/bookings');
    assert.equal(bookingEndpoint.status, 404, 'retired booking API is no longer mounted');
  } finally { await stopServer(server); }
  console.log('FINDit HTTP smoke test passed.');
}

run()
  .then(closeDatabase)
  .catch(async (error) => { console.error(error.stack || error.message); await closeDatabase().catch(() => undefined); process.exitCode = 1; })
  .finally(async () => { await fs.rm(testDirectory, { recursive: true, force: true }); });

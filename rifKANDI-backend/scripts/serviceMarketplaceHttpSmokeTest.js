const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const testDirectory = path.join(os.tmpdir(), `rifkando-service-marketplace-${crypto.randomUUID()}`);
process.env.NODE_ENV = 'test';
process.env.APP_ENV = 'test';
if (process.env.SERVICES_TEST_DATABASE_URL) {
  const url = new URL(process.env.SERVICES_TEST_DATABASE_URL);
  assert.equal(url.protocol, 'postgresql:');
  assert.equal(url.hostname, '127.0.0.1', 'Services tests require disposable loopback PostgreSQL');
  assert.equal(url.pathname, '/service_payment_test');
  assert.equal(url.search, '');
  process.env.DATABASE_ENGINE = 'postgres';
  process.env.DATABASE_URL = url.href;
  process.env.POSTGRES_SSL = 'false';
} else {
  process.env.DATABASE_ENGINE = 'sqlite';
  process.env.DATABASE_PATH = path.join(testDirectory, 'rifkando.db');
}
process.env.FEATURE_FLAGS = 'services=true,cmi_payments=false,wallet_payments=false';
process.env.OBJECT_STORAGE_DRIVER = 'local';
process.env.JWT_SECRET = 'service-marketplace-test-secret-that-is-long-enough';
process.env.SESSION_SECRET = 'service-marketplace-session-secret-that-is-long-enough';
process.env.CLIENT_URL = 'https://www.rifkando.test';
process.env.UPLOADS_DIR = path.join(testDirectory, 'uploads');
process.env.SELLER_COMMISSION_ACCOUNT_HOLDER = 'rifKANDO Test Account';
process.env.SELLER_COMMISSION_BANK_NAME = 'Attijariwafa bank';
process.env.SELLER_COMMISSION_RIB = '123456789012345678901234';
fsSync.mkdirSync(testDirectory, { recursive: true });

const db = require('../src/config/database');
const app = require('../src/app');
const { establishTestSessionForEmail } = require('./helpers/testSession');

let nextPhoneSuffix = 1;
const runStatement = (sql, params = []) => new Promise((resolve, reject) => {
  db.run(sql, params, function onComplete(error) {
    if (error) return reject(error);
    return resolve({ lastID: this.lastID, changes: this.changes });
  });
});
const closeDatabase = () => new Promise((resolve, reject) => db.close((error) => (error ? reject(error) : resolve())));
const startServer = () => new Promise((resolve) => {
  const server = app.listen(0, '127.0.0.1', () => resolve(server));
});
const stopServer = (server) => new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));

const createUser = async (name, role) => {
  const email = `${name.toLowerCase().replaceAll(' ', '-')}@services.test`;
  const result = await runStatement(
    'INSERT INTO users (name, email, password, phone, role, city, country) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [name, email, 'not-used-in-test', `06${String(nextPhoneSuffix++).padStart(8, '0')}`, role, 'Nador', 'Morocco']
  );
  return { id: result.lastID, email };
};
const sessionHeaders = async (user) => {
  const session = await establishTestSessionForEmail(db, user.email);
  return { Cookie: session.cookies.join('; '), 'X-CSRF-Token': session.csrfToken };
};
const fetchJson = async (port, pathname, options = {}) => {
  const response = await fetch(`http://127.0.0.1:${port}${pathname}`, options);
  return { response, body: await response.json() };
};
const postJson = (port, pathname, headers, payload) => fetchJson(port, pathname, {
  method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
});
const getRow = (sql, params = []) => new Promise((resolve, reject) => {
  db.get(sql, params, (error, row) => (error ? reject(error) : resolve(row)));
});

async function run() {
  await db.ready;
  assert.equal(Number((await getRow('SELECT COUNT(*) AS count FROM users')).count), 0, 'Refusing to modify a nonempty test database');
  const seller = await createUser('Service Provider', 'seller');
  const buyer = await createUser('Service Client', 'buyer');
  const secondBuyer = await createUser('Second Client', 'buyer');
  const founder = await createUser('Founder Controller', 'admin');
  await runStatement('UPDATE users SET email = ? WHERE id = ?', ['achoukti1999@gmail.com', founder.id]);
  const server = await startServer();
  const port = server.address().port;
  try {
    const sellerHeaders = await sessionHeaders(seller);
    const buyerHeaders = await sessionHeaders(buyer);
    const secondBuyerHeaders = await sessionHeaders(secondBuyer);
    const founderHeaders = await sessionHeaders({ ...founder, email: 'achoukti1999@gmail.com' });

    const profile = await fetchJson(port, '/api/my-service-profile', {
      method: 'PUT', headers: { ...sellerHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({
        headline: 'Professional visual designer', introduction: 'I help local brands present themselves clearly online.',
        experience_summary: 'Five years designing identity systems, menus, social templates, and launch assets.',
        skills: ['Brand design', 'Figma'], languages: ['Arabic', 'French'], credentials: [], availability: 'available', response_time: 'Usually within one business day',
      }),
    });
    assert.equal(profile.response.status, 200, 'provider can save a public professional profile');

    const payoutProfile = await fetchJson(port, '/api/my-service-payout-profile', {
      method: 'PUT', headers: { ...sellerHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({
        account_holder: 'Service Provider Test', payout_method: 'bank_transfer', bank_name: 'Test Bank',
        rib: '123456789012345678901234', payout_phone: '0600000000',
      }),
    });
    assert.equal(payoutProfile.response.status, 200, 'provider can save private payout details');
    const privatePayoutProfile = await fetchJson(port, '/api/my-service-payout-profile', { headers: sellerHeaders });
    assert.equal(privatePayoutProfile.response.status, 200, 'provider can read their own private payout details');
    assert.equal(privatePayoutProfile.body.profile.rib, '123456789012345678901234');

    // Credentials are optional public proof—not identity verification. Exercise
    // both supported formats and prove that the published profile only accepts
    // URLs generated by the dedicated credential upload route.
    const uploadCredential = async (filename, contentType, content) => {
      const form = new FormData();
      form.append('credential', new Blob([content], { type: contentType }), filename);
      return fetchJson(port, '/api/upload-service-credential', {
        method: 'POST', headers: sellerHeaders, body: form,
      });
    };
    const diplomaPdf = await uploadCredential('design-diploma.pdf', 'application/pdf', Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF'));
    assert.equal(diplomaPdf.response.status, 201, 'provider can upload a valid PDF credential proof');
    assert.equal(diplomaPdf.body.type, 'pdf');
    assert.match(diplomaPdf.body.url, /service-credential-proofs\/.+\.pdf$/, 'PDF proof is stored in the dedicated public prefix');
    const certificateImage = await uploadCredential('figma-certificate.png', 'image/png', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64'));
    assert.equal(certificateImage.response.status, 201, 'provider can upload a valid image credential proof');
    assert.equal(certificateImage.body.type, 'image');

    const credentials = [
      { title: 'Visual design diploma', issuer: 'Design Institute', year: '2024', proof_url: diplomaPdf.body.url, proof_type: diplomaPdf.body.type },
      { title: 'Figma certificate', issuer: 'Figma Academy', year: '2025', proof_url: certificateImage.body.url, proof_type: certificateImage.body.type },
    ];
    const profileWithCredentials = await fetchJson(port, '/api/my-service-profile', {
      method: 'PUT', headers: { ...sellerHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({
        headline: 'Professional visual designer', introduction: 'I help local brands present themselves clearly online.',
        experience_summary: 'Five years designing identity systems, menus, social templates, and launch assets.',
        skills: ['Brand design', 'Figma'], languages: ['Arabic', 'French'], credentials, availability: 'available', response_time: 'Usually within one business day',
      }),
    });
    assert.equal(profileWithCredentials.response.status, 200, 'provider can publish public credential metadata with dedicated proof URLs');
    const forgedCredential = await fetchJson(port, '/api/my-service-profile', {
      method: 'PUT', headers: { ...sellerHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({
        headline: 'Professional visual designer', introduction: 'I help local brands present themselves clearly online.',
        experience_summary: 'Five years designing identity systems, menus, social templates, and launch assets.',
        skills: ['Brand design', 'Figma'], languages: ['Arabic', 'French'],
        credentials: [{ ...credentials[0], proof_url: 'https://example.test/untrusted-diploma.pdf' }], availability: 'available', response_time: 'Usually within one business day',
      }),
    });
    assert.equal(forgedCredential.response.status, 422, 'arbitrary external credential links are rejected');
    const publicProvider = await fetchJson(port, `/api/service-providers/${seller.id}`);
    assert.equal(publicProvider.response.status, 200, 'a unified public profile exposes a provider professional layer');
    assert.deepEqual(publicProvider.body.profile.credentials, credentials, 'only the provider’s approved public credential metadata is visible');

    const created = await fetchJson(port, '/api/services', {
      method: 'POST', headers: { ...sellerHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({
        title: 'Professional restaurant menu design', category: 'design', price: 450,
        description: 'A practical restaurant menu design for local businesses, prepared for print and social media use.',
        delivery_time: '3 days', revisions: 2, image: '', media: [],
        deliverables: ['Two initial menu concepts', 'Print-ready PDF'], client_requirements: ['Menu items and prices', 'Logo or business name'],
      }),
    });
    assert.equal(created.response.status, 201, 'provider can publish a service offer');
    const serviceId = created.body.service.id;

    const packageCreated = await fetchJson(port, `/api/services/${serviceId}/packages`, {
      method: 'POST', headers: { ...sellerHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({
        name: 'Starter menu', price: 600, delivery_time: '3 days', revisions: 2, features: 'Two concepts\nPrint-ready PDF',
      }),
    });
    assert.equal(packageCreated.response.status, 201, `provider can create a package through the modular service route: ${JSON.stringify(packageCreated.body)}`);
    const packageId = packageCreated.body.package.id;

    const detail = await fetchJson(port, `/api/services/${serviceId}`);
    assert.equal(detail.response.status, 200, 'public service page loads');
    assert.deepEqual(detail.body.service.deliverables, ['Two initial menu concepts', 'Print-ready PDF']);
    assert.equal(detail.body.service.packages[0].id, packageId, 'public service page exposes real package choices');

    const discovery = await fetchJson(port, '/api/services?q=figma&category=design&city=Nador&language=french&availability=available&sort=price_low');
    assert.equal(discovery.response.status, 200, 'public service discovery accepts bounded filters');
    assert.equal(discovery.body.pagination.total, 1, 'service discovery returns the matching provider offer');
    assert.equal(discovery.body.services[0].id, serviceId, 'service discovery returns the expected public service');
    assert.equal(discovery.body.filters.sort, 'price_low', 'service discovery exposes the applied safe sort');
    assert.equal(discovery.body.filters.language, 'french', 'service discovery applies the requested provider language filter');
    const unsafeDiscovery = await fetchJson(port, '/api/services?sort=rating%3BDROP%20TABLE%20services&availability=invalid');
    assert.equal(unsafeDiscovery.response.status, 200, 'unsafe discovery values are safely ignored');
    assert.equal(unsafeDiscovery.body.filters.sort, 'newest', 'unsafe sort falls back to the safe default');
    assert.equal(unsafeDiscovery.body.filters.availability, '', 'invalid availability falls back to no availability filter');

    const requested = await fetchJson(port, `/api/services/${serviceId}/requests`, {
      method: 'POST', headers: { ...buyerHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ packageId, requirements: 'I need a bilingual menu for a small café opening next month.' }),
    });
    assert.equal(requested.response.status, 201, 'buyer can create a request');
    const requestId = requested.body.request.id;

    const replay = await fetchJson(port, `/api/services/${serviceId}/requests`, {
      method: 'POST', headers: { ...buyerHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ packageId, requirements: 'This duplicate request must be rejected safely.' }),
    });
    assert.equal(replay.response.status, 409, 'active duplicate requests are prevented');

    const unauthorizedTransition = await fetchJson(port, `/api/service-orders/${requestId}/status`, {
      method: 'PATCH', headers: { ...secondBuyerHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'complete' }),
    });
    assert.equal(unauthorizedTransition.response.status, 409, 'unrelated users cannot change a service request');

    for (const [headers, action, note] of [
      [sellerHeaders, 'accept', 'The brief is clear. I can start this week.'],
    ]) {
      const transition = await fetchJson(port, `/api/service-orders/${requestId}/status`, {
        method: 'PATCH', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ action, note }),
      });
      assert.equal(transition.response.status, 200, `service transition ${action} succeeds`);
    }

    const blockedStart = await fetchJson(port, `/api/service-orders/${requestId}/status`, {
      method: 'PATCH', headers: { ...sellerHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'start' }),
    });
    assert.equal(blockedStart.response.status, 409, 'provider cannot begin before a bank transfer is verified');
    const initialQueue = await fetchJson(port, '/api/admin/service-reconciliation', { headers: founderHeaders });
    assert.equal(initialQueue.response.status, 200);
    const pending = initialQueue.body.transfers.find((transfer) => Number(transfer.service_order_id) === Number(requestId));
    assert.equal(pending?.payment_status, 'awaiting_payment', 'acceptance queues the transfer before the buyer submits anything');
    const instructions = await fetchJson(port, `/api/service-orders/${requestId}/payment-instructions`, {
      method: 'POST', headers: buyerHeaders,
    });
    assert.equal(instructions.response.status, 200, 'buyer can open bank transfer instructions after acceptance');
    assert.equal(instructions.response.headers.get('cache-control'), 'private, no-store');
    assert.equal(instructions.body.instructions.amount, 600, 'payment amount uses the selected package amount');
    assert.equal(instructions.body.instructions.rib, process.env.SELLER_COMMISSION_RIB, 'bank details originate only from server configuration');
    const submitTransfer = await fetchJson(port, `/api/service-orders/${requestId}/payment-submission`, {
      method: 'POST', headers: { ...buyerHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ transferReference: 'ATW-TEST-2026-001', note: 'Transferred from the client account.' }),
    });
    assert.equal(submitTransfer.response.status, 200, 'buyer can submit a transfer reference for review');
    const submissionPath = `/api/service-orders/${requestId}/payment-submission`;
    const duplicateSubmission = await postJson(port, submissionPath, buyerHeaders, { transferReference: 'REPLACE-ORIGINAL' });
    assert.equal(duplicateSubmission.response.status, 409, 'duplicate submission is not reported as a new success');
    const unauthorizedReconciliation = await fetchJson(port, '/api/admin/service-reconciliation', { headers: sellerHeaders });
    assert.equal(unauthorizedReconciliation.response.status, 403, 'provider cannot access private service reconciliation');
    const reconciliation = await fetchJson(port, '/api/admin/service-reconciliation', { headers: founderHeaders });
    assert.equal(reconciliation.response.status, 200, 'named founder can access service reconciliation');
    assert.equal(reconciliation.response.headers.get('cache-control'), 'private, no-store');
    assert.equal(reconciliation.body.transfers[0].payment_status, 'submitted', 'submitted transfer is visible to the founder');
    assert.equal(reconciliation.body.transfers[0].transfer_reference, 'ATW-TEST-2026-001');
    const transferId = reconciliation.body.transfers[0].id;
    const verifyPath = `/api/admin/service-reconciliation/${transferId}/verify`;
    const payoutPath = `/api/admin/service-reconciliation/${transferId}/payout`;
    assert.equal((await postJson(port, verifyPath, sellerHeaders, { action: 'verify' })).response.status, 403);
    const rejected = await postJson(port, verifyPath, founderHeaders, { action: 'reject', note: 'Bank statement amount did not match the order.' });
    assert.equal(rejected.response.status, 200, 'finance can reject a mismatched transfer after checking the bank');
    const startAfterRejection = await fetchJson(port, `/api/service-orders/${requestId}/status`, {
      method: 'PATCH', headers: { ...sellerHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'start' }),
    });
    assert.equal(startAfterRejection.response.status, 409, 'rejected payment does not unlock work');
    const corrected = await postJson(port, submissionPath, buyerHeaders, { transferReference: 'ATW-TEST-CORRECTED', amount: 1, currency: 'USD' });
    assert.equal(corrected.response.status, 200, 'buyer can correct a rejected transfer');
    const afterCorrection = await getRow('SELECT amount_minor, payment_status FROM service_payment_transfers WHERE id = ?', [transferId]);
    assert.equal(Number(afterCorrection.amount_minor), 60000, 'buyer input cannot change the agreed amount');
    assert.equal(afterCorrection.payment_status, 'submitted', 'buyer submission cannot verify the transfer');
    const instructionsAfterCorrection = await fetchJson(port, `/api/service-orders/${requestId}/payment-instructions`, { method: 'POST', headers: buyerHeaders });
    assert.equal(instructionsAfterCorrection.body.instructions.currency, 'MAD', 'manual transfers are MAD-only');
    const verifications = await Promise.all([1, 2].map(() =>
      postJson(port, verifyPath, founderHeaders, { action: 'verify', note: 'Matched to the bank account.' })));
    assert.deepEqual(verifications.map(({ response }) => response.status).sort(), [200, 409], 'concurrent verification has exactly one winner');
    assert.equal((await postJson(port, payoutPath, founderHeaders, { payoutReference: 'PREMATURE-PAYOUT' })).response.status, 409, 'verified but incomplete work cannot be paid out');
    const startAfterVerification = await fetchJson(port, `/api/service-orders/${requestId}/status`, {
      method: 'PATCH', headers: { ...sellerHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'start', note: 'Payment verified; work has started.' }),
    });
    assert.equal(startAfterVerification.response.status, 200, 'provider can begin after founder verification');

    const privateWorkroom = await fetchJson(port, `/api/service-orders/${requestId}/workroom`, { headers: secondBuyerHeaders });
    assert.equal(privateWorkroom.response.status, 403, 'unrelated users cannot read a private service workroom');
    const invalidDelivery = await fetchJson(port, `/api/service-orders/${requestId}/workroom/entries`, {
      method: 'POST', headers: { ...buyerHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'delivery', body: 'A buyer must not be able to impersonate a provider delivery.', delivery_url: 'https://example.test/deliverable' }),
    });
    assert.equal(invalidDelivery.response.status, 409, 'only the provider can deliver work');
    const delivery = await fetchJson(port, `/api/service-orders/${requestId}/workroom/entries`, {
      method: 'POST', headers: { ...sellerHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'delivery', body: 'The first version is ready for your review.', delivery_url: 'https://example.test/first-version' }),
    });
    assert.equal(delivery.response.status, 201, 'provider can deliver work through the private workroom');
    assert.equal(delivery.body.status, 'submitted', 'delivery atomically moves the service request to submitted');
    const buyerWorkroom = await fetchJson(port, `/api/service-orders/${requestId}/workroom`, { headers: buyerHeaders });
    assert.equal(buyerWorkroom.response.status, 200, 'buyer can read their private service workroom');
    assert.equal(buyerWorkroom.body.workroom.entries[0].entry_type, 'delivery');
    const revision = await fetchJson(port, `/api/service-orders/${requestId}/workroom/entries`, {
      method: 'POST', headers: { ...buyerHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'revision', body: 'Please make the heading more visible.' }),
    });
    assert.equal(revision.response.status, 201, 'buyer can request a revision through the workroom');
    assert.equal(revision.body.status, 'revision_requested', 'revision atomically returns the project to the provider');

    for (const [headers, action, note] of [
      [sellerHeaders, 'start', 'I am applying the requested revision.'],
    ]) {
      const transition = await fetchJson(port, `/api/service-orders/${requestId}/status`, {
        method: 'PATCH', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ action, note }),
      });
      assert.equal(transition.response.status, 200, `service transition ${action} succeeds`);
    }
    const revisedDelivery = await fetchJson(port, `/api/service-orders/${requestId}/workroom/entries`, {
      method: 'POST', headers: { ...sellerHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'delivery', body: 'The revised files are ready for approval.', delivery_url: 'https://example.test/revised-version' }),
    });
    assert.equal(revisedDelivery.response.status, 201, 'provider can submit a revised delivery');
    const openedDispute = await fetchJson(port, `/api/service-orders/${requestId}/disputes`, {
      method: 'POST', headers: { ...buyerHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({
        reason: 'not_as_agreed', description: 'The final version still misses a required bilingual section.',
      }),
    });
    assert.equal(openedDispute.response.status, 201, 'buyer can open a verified-payment service dispute');
    const heldDisputes = await fetchJson(port, '/api/admin/service-reconciliation', { headers: founderHeaders });
    assert.equal(heldDisputes.response.status, 200);
    assert.equal(heldDisputes.body.transfers[0].payout_status, 'withheld', 'an open dispute holds provider settlement');
    assert.equal((await postJson(port, payoutPath, founderHeaders, { payoutReference: 'DISPUTED-PAYOUT' })).response.status, 409);
    const resolvedDispute = await fetchJson(port, `/api/admin/service-disputes/${openedDispute.body.dispute.id}/resolve`, {
      method: 'POST', headers: { ...founderHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({
        action: 'resolve_provider', note: 'The delivery evidence meets the agreed service scope.', reference: '',
      }),
    });
    assert.equal(resolvedDispute.response.status, 200, 'founder can resolve a service dispute with an auditable note');
    const resolvedRecord = await getRow('SELECT status, resolved_by FROM service_disputes WHERE id = ?', [openedDispute.body.dispute.id]);
    assert.equal(resolvedRecord.status, 'resolved_provider');
    assert.equal(Number(resolvedRecord.resolved_by), Number(founder.id), 'record the finance actor on both database engines');
    assert.equal((await postJson(port, `/api/admin/service-disputes/${openedDispute.body.dispute.id}/resolve`, founderHeaders,
      { action: 'resolve_buyer', note: 'A closed dispute must not become a refund.', reference: 'NO-REFUND' })).response.status, 409);
    const completion = await fetchJson(port, `/api/service-orders/${requestId}/status`, {
      method: 'PATCH', headers: { ...buyerHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'complete', note: 'The final result is approved.' }),
    });
    assert.equal(completion.response.status, 200, 'buyer can complete the reviewed service request');

    const duePayouts = await fetchJson(port, '/api/admin/service-reconciliation', { headers: founderHeaders });
    assert.equal(duePayouts.response.status, 200);
    assert.equal(duePayouts.body.transfers[0].payout_status, 'due', 'provider payout becomes due only after buyer completion');
    const payoutReferences = ['SELLER-TEST-001', 'SELLER-TEST-002'];
    const payouts = await Promise.all(payoutReferences.map((payoutReference) =>
      postJson(port, payoutPath, founderHeaders, { payoutReference, note: 'Transferred to the provider.' })));
    assert.deepEqual(payouts.map(({ response }) => response.status).sort(), [200, 409], 'concurrent payout recording has exactly one winner');
    const settled = await getRow('SELECT payout_status, payout_reference, commission_minor, provider_payout_minor FROM service_payment_transfers WHERE id = ?', [transferId]);
    assert.equal(settled.payout_status, 'paid');
    assert.equal(settled.payout_reference, payoutReferences[payouts.findIndex(({ response }) => response.status === 200)]);
    assert.equal(Number(settled.commission_minor), 3000);
    assert.equal(Number(settled.provider_payout_minor), 57000);

    const review = await fetchJson(port, `/api/service-orders/${requestId}/review`, {
      method: 'POST', headers: { ...buyerHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ rating: 5, comment: 'Clear communication and a useful final result.' }),
    });
    assert.equal(review.response.status, 201, 'completed service buyer can review once');
    const repeatedReview = await fetchJson(port, `/api/service-orders/${requestId}/review`, {
      method: 'POST', headers: { ...buyerHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ rating: 5, comment: 'A second review must not be accepted.' }),
    });
    assert.equal(repeatedReview.response.status, 409, 'service reviews are one per completed request');

    const unavailable = await fetchJson(port, '/api/my-service-profile', {
      method: 'PUT', headers: { ...sellerHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({
        headline: 'Professional visual designer', introduction: 'I help local brands present themselves clearly online.',
        experience_summary: 'Five years designing identity systems, menus, social templates, and launch assets.',
        skills: ['Brand design', 'Figma'], languages: ['Arabic', 'French'], credentials: [], availability: 'unavailable', response_time: 'Usually within one business day',
      }),
    });
    assert.equal(unavailable.response.status, 200);
    const unavailableRequest = await fetchJson(port, `/api/services/${serviceId}/requests`, {
      method: 'POST', headers: { ...secondBuyerHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ packageId, requirements: 'I want to hire this provider while they are unavailable.' }),
    });
    assert.equal(unavailableRequest.response.status, 409, 'unavailable providers cannot receive new requests');
  } finally {
    await stopServer(server);
  }
  console.log('Service marketplace workflow smoke test passed (%s).', process.env.DATABASE_ENGINE);
}

run()
  .then(closeDatabase)
  .catch(async (error) => {
    console.error(error.stack || error.message);
    await closeDatabase().catch(() => undefined);
    process.exitCode = 1;
  })
  .finally(async () => { await fs.rm(testDirectory, { recursive: true, force: true }); });

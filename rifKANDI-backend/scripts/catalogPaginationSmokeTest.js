const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fsSync = require('node:fs');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

const testDirectory = path.join(os.tmpdir(), `rifkando-catalog-pagination-${crypto.randomUUID()}`);
process.env.NODE_ENV = 'test';
process.env.DATABASE_ENGINE = 'sqlite';
process.env.DATABASE_PATH = path.join(testDirectory, 'rifkando.db');
process.env.JWT_SECRET = 'catalog-pagination-test-secret-that-is-long-enough';
process.env.SESSION_SECRET = 'catalog-pagination-session-secret-that-is-long-enough';
process.env.CLIENT_URL = 'https://www.rifkando.test';
// This suite validates preserved catalog implementations, not the focused
// production launch policy, so it opts into those domains explicitly.
process.env.FEATURE_FLAGS = 'checkout=true,cmi_payments=false,wallet_payments=false,digital_downloads=true,courses=true,services=true,digital=true';
fsSync.mkdirSync(testDirectory, { recursive: true });

const db = require('../src/config/database');
const app = require('../src/app');

const runStatement = (sql, params = []) => new Promise((resolve, reject) => {
  db.run(sql, params, function onComplete(error) {
    if (error) return reject(error);
    return resolve({ lastID: this.lastID });
  });
});

const closeDatabase = () => new Promise((resolve, reject) => {
  db.close((error) => (error ? reject(error) : resolve()));
});

const startServer = () => new Promise((resolve) => {
  const server = app.listen(0, '127.0.0.1', () => resolve(server));
});

const stopServer = (server) => new Promise((resolve, reject) => {
  server.close((error) => (error ? reject(error) : resolve()));
});

const fetchJson = async (port, pathname) => {
  const response = await fetch(`http://127.0.0.1:${port}${pathname}`);
  return { response, body: await response.json() };
};

const seedCatalog = async () => {
  const seller = await runStatement(
    "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, 'seller')",
    ['Catalog Pagination Seller', 'catalog-pagination-seller@example.test', 'not-used-in-this-test']
  );
  await runStatement("INSERT INTO products (title, price, seller_id, status, marketplace_section) VALUES ('Food', 12, ?, 'published', 'mida')", [seller.lastID]);
  const buyer = await runStatement(
    "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, 'buyer')",
    ['Catalog Pagination Buyer', 'catalog-pagination-buyer@example.test', 'not-used-in-this-test']
  );

  for (let index = 1; index <= 13; index += 1) {
    const suffix = String(index).padStart(2, '0');
    await runStatement(
      "INSERT INTO courses (title, description, price, category, level, instructor_id, status) VALUES (?, ?, ?, ?, ?, ?, 'published')",
      [`Course ${suffix}`, 'Catalog pagination test course.', index, 'Programming', 'beginner', seller.lastID]
    );
    await runStatement(
      "INSERT INTO services (title, description, price, category, provider_id, status) VALUES (?, ?, ?, ?, ?, 'published')",
      [`Service ${suffix}`, 'Catalog pagination test service.', index, 'Design', seller.lastID]
    );
    await runStatement(
      "INSERT INTO digital_products (title, description, price, category, seller_id, status, file_url) VALUES (?, ?, ?, ?, ?, 'published', ?)",
      [`Digital ${suffix}`, 'Catalog pagination test digital product.', index, 'Ebooks', seller.lastID, `private/digital-files-user-${seller.lastID}/file-${suffix}.pdf`]
    );
    await runStatement(
      `INSERT INTO findit_requests
        (request_number, buyer_id, title, description, category, city, preferred_condition, budget_max, budget_max_minor, status, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, 'any', ?, ?, 'active', datetime('now', '+7 days'))`,
      [`FIND-SEED-${suffix}`, buyer.lastID, `FINDit Request ${suffix}`, 'Catalog pagination test buyer request.', 'Auto & Parts', 'Tangier', index * 100, index * 10000]
    );
  }
};

const assertCatalogPagination = async (port, pathname, collection) => {
  const querySeparator = pathname.includes('?') ? '&' : '?';
  const firstPage = await fetchJson(port, `${pathname}${querySeparator}page=1&limit=12`);
  assert.equal(firstPage.response.status, 200, `${pathname} first page must succeed`);
  assert.match(firstPage.response.headers.get('cache-control') || '', /max-age=\d+/, `${pathname} must be safely cacheable`);
  assert.equal(firstPage.body[collection].length, 12, `${pathname} must return the requested page size`);
  assert.deepEqual(firstPage.body.pagination, {
    page: 1,
    limit: 12,
    total: 13,
    totalPages: 2,
    hasNextPage: true,
  });

  const secondPage = await fetchJson(port, `${pathname}${querySeparator}page=2&limit=12`);
  assert.equal(secondPage.response.status, 200, `${pathname} second page must succeed`);
  assert.equal(secondPage.body[collection].length, 1, `${pathname} final page must contain the remaining record`);
  assert.equal(secondPage.body.pagination.hasNextPage, false, `${pathname} must identify the final page`);

  // 100 is accepted by the strictest public query validator, then the shared
  // pagination layer caps the actual page size to 50.
  const cappedPage = await fetchJson(port, `${pathname}${querySeparator}limit=100`);
  assert.equal(cappedPage.response.status, 200, `${pathname} capped page must succeed: ${JSON.stringify(cappedPage.body)}`);
  assert.equal(cappedPage.body.pagination.limit, 50, `${pathname} must cap untrusted page sizes`);
};

const checkCatalogWork = async (port) => {
  const lists = [
    ['courses', 'courses', 'course_media', 'course_id'],
    ['services', 'services', 'service_media', 'service_id'],
    ['findit/requests', 'requests', 'findit_request_media', 'request_id'],
  ];
  for (const [, , table, owner] of lists) {
    for (const id of [12, 13]) {
      for (const position of [2, 1]) {
        const fields = owner === 'request_id' ? '' : ', media_type';
        const type = fields ? ", 'image'" : '';
        await runStatement(`INSERT INTO ${table} (${owner}, media_url, display_order${fields}) VALUES (?, ?, ?${type})`,
          [id, `/uploads/${id}-${position}.jpg`, position]);
      }
    }
  }
  const queries = [];
  const originals = { get: db.get, all: db.all };
  for (const [method, original] of Object.entries(originals)) {
    db[method] = function (sql, ...args) {
      if (/^\s*SELECT/i.test(sql)) queries.push(sql);
      return original.call(this, sql, ...args);
    };
  }
  try {
    for (const [path, key] of [...lists, ['products?section=mida', 'products']]) {
      const url = '/api/' + path + (path.includes('?') ? '&' : '?');
      queries.length = 0;
      const full = await fetchJson(port, url + 'limit=12');
      assert.equal(full.response.status, 200);
      const reads = queries.length;
      if (key !== 'products') {
        assert.equal(reads, 3, path + ' must batch media');
        const rows = full.body[key];
        assert.ok(rows.some(row => row.media.length > 0));
        for (const row of rows) {
          const expected = row.id >= 12 ? [1, 2].map(n => `/uploads/${row.id}-${n}.jpg`) : [];
          assert.deepEqual(row.media.map(item => item.media_url), expected);
          assert.ok(row.media.every(item => !Object.hasOwn(item, 'parent_key')));
        }
      }
      queries.length = 0;
      const summary = await fetchJson(port, url + 'limit=1&view=count');
      assert.equal(summary.response.status, 200);
      assert.equal(summary.body.pagination.total, full.body.pagination.total);
      assert.equal(queries.length, 1);
      assert.equal(Object.hasOwn(summary.body, key), false);
      console.log('Catalog reads:', path, reads, 'count:', queries.length, 'bytes:', JSON.stringify(summary.body).length);
    }
  } finally {
    Object.assign(db, originals);
  }
  // Concurrent GETs against this process's loopback server and temporary DB only.
  const times = [];
  await Promise.all(Array.from({ length: 8 }, async (_, worker) => {
    for (let i = 0; i < 6; i++) {
      const [path, key] = lists[(worker + i) % lists.length];
      const start = performance.now();
      const { response, body } = await fetchJson(port, '/api/' + path + '?limit=12');
      assert.equal(response.status, 200);
      assert.equal(body[key].length, 12);
      times.push(performance.now() - start);
    }
  }));
  times.sort((a, b) => a - b);
  console.log('Concurrent catalog:', times.length, 'passed; p95 ms:', Math.ceil(times[Math.ceil(times.length * 0.95) - 1]));
};

const run = async () => {
  await db.ready;
  await seedCatalog();

  const server = await startServer();
  const port = server.address().port;
  try {
    await checkCatalogWork(port);
    await assertCatalogPagination(port, '/api/courses', 'courses');
    await assertCatalogPagination(port, '/api/services', 'services');
    await assertCatalogPagination(port, '/api/digital', 'products');
    await assertCatalogPagination(port, '/api/findit/requests', 'requests');

    const digitalPage = await fetchJson(port, '/api/digital?page=1&limit=12');
    assert.equal(Object.hasOwn(digitalPage.body.products[0], 'file_url'), false, 'catalog responses must not expose private digital file references');
  } finally {
    await stopServer(server);
  }

  console.log('Catalog pagination smoke test passed.');
};

run()
  .then(closeDatabase)
  .catch(async (error) => {
    console.error(error.stack || error.message);
    try {
      await closeDatabase();
    } catch (_) {
      // Preserve the original failure.
    }
    process.exitCode = 1;
  })
  .finally(async () => {
    await fs.rm(testDirectory, { recursive: true, force: true });
  });

'use strict';

const monitorUserAgent = 'rifKANDO-Monitor/1.0 (+https://www.rifkando.com/contact)';

function monitorHeaders(headers = {}) {
  const output = new Headers(headers);
  output.set('User-Agent', monitorUserAgent);
  return output;
}

const EDGE_BLOCKED = 'EDGE_BLOCKED';

function summarizeFailures(errors) {
  if (!errors.length) return null;
  const result = new Error(errors.map(error => error.message).join('; '));
  if (errors.every(error => error.code === EDGE_BLOCKED)) result.code = EDGE_BLOCKED;
  return result;
}

function verifyRelease(label, actual, expected = process.env.EXPECTED_RELEASE_SHA) {
  if (!expected) return;
  if (!/^[0-9a-f]{40}$/i.test(expected)) throw new Error('Expected release must be a full commit SHA.');
  if (actual?.toLowerCase() !== expected.toLowerCase()) {
    throw new Error(label + ' is not serving the expected commit (or its release marker is missing).');
  }
}

function expectMonitorHttp200(label, response) {
  const challenged = response.headers.get('cf-mitigated') === 'challenge';
  if (response.status === 200 && !challenged) return;
  const ray = response.headers.get('cf-ray');
  const requestId = response.headers.get('x-request-id');
  const provider = response.headers.get('server')?.toLowerCase();
  const details = [
    challenged && 'Cloudflare challenge',
    provider === 'cloudflare' && 'Cloudflare edge',
    /^[a-f0-9]+-[A-Z]{3}$/i.test(ray || '') && 'CF-Ray ' + ray,
    /^[a-f0-9-]{36}$/i.test(requestId || '') && 'request ID ' + requestId,
  ].filter(Boolean);
  const error = new Error(`${label} HTTP ${response.status}${details.length ? ' (' + details.join(', ') + ')' : ''}`);
  if (challenged) error.code = EDGE_BLOCKED;
  throw error;
}

module.exports = { EDGE_BLOCKED, summarizeFailures, monitorHeaders, verifyRelease, expectMonitorHttp200 };

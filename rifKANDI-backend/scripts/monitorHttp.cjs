'use strict';

const monitorUserAgent = 'rifKANDO-Monitor/1.0 (+https://www.rifkando.com/contact)';

function expectMonitorHttp200(label, response) {
  if (response.status === 200) return;
  const ray = response.headers.get('cf-ray');
  const requestId = response.headers.get('x-request-id');
  const provider = response.headers.get('server')?.toLowerCase();
  const details = [
    response.headers.get('cf-mitigated') === 'challenge' && 'Cloudflare challenge',
    provider === 'cloudflare' && 'Cloudflare edge',
    /^[a-f0-9]+-[A-Z]{3}$/i.test(ray || '') && 'CF-Ray ' + ray,
    /^[a-f0-9-]{36}$/i.test(requestId || '') && 'request ID ' + requestId,
  ].filter(Boolean);
  throw new Error(`${label} HTTP ${response.status}${details.length ? ' (' + details.join(', ') + ')' : ''}`);
}

module.exports = { monitorUserAgent, expectMonitorHttp200 };

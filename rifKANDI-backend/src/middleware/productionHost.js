// Restrict routing, not authentication: a matching Host does not prove the
// request passed through Cloudflare. Never use X-Forwarded-Host for this gate.
function productionHost(env = process.env) {
  const enabled = Boolean(env.RAILWAY_SERVICE_ID) && env.RAILWAY_ENVIRONMENT_NAME === 'production';
  return (req, res, next) => {
    if (!enabled) return next();
    const host = (req.headers.host || '').toLowerCase();
    if (/^api\.rifkando\.com\.?(?::443)?$/.test(host)) return next();

    // Railway deployment probes and the container's built-in readiness probe.
    const probe = /^(?:healthcheck\.railway\.app|localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/.test(host);
    if (probe && ['GET', 'HEAD'].includes(req.method) && ['/ready', '/health'].includes(req.path)) {
      return next();
    }
    return res.status(421).set('Cache-Control', 'no-store').end();
  };
}

module.exports = { productionHost };

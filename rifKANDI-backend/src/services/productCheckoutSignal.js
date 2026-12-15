const { log } = require('./observabilityService');

const PRODUCT_CHECKOUT_SIGNAL_PATH = '/api/telemetry/product-checkout';
const stages = new Set(['opened', 'review_reached', 'submit_attempted']);

function isProductCheckoutSignalPath(path) {
  return String(path).toLowerCase().replace(/\/+$/, '') === PRODUCT_CHECKOUT_SIGNAL_PATH;
}

function makeProductCheckoutSignalHandler({ emit = log, now = Date.now } = {}) {
  let minute = -1;
  let accepted = 0;
  return (req, res) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)
      || Object.keys(body).length !== 1 || !stages.has(body.stage)) {
      return res.status(422).end();
    }
    const currentMinute = Math.floor(now() / 60000);
    if (currentMinute !== minute) {
      minute = currentMinute;
      accepted = 0;
    }
    // Fixed process-level bound; no IP address or user key is stored.
    if (accepted >= 300) return res.status(429).end();
    accepted += 1;
    emit('info', 'product_cod_checkout_stage', { stage: body.stage });
    return res.status(204).end();
  };
}

module.exports = { PRODUCT_CHECKOUT_SIGNAL_PATH, isProductCheckoutSignalPath, makeProductCheckoutSignalHandler };

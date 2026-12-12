const express = require('express');
const { get, run } = require('../services/bookingProtocolService');

const initialOnboarding = JSON.stringify({ step: 'welcome', tips: [] });
const nextStep = Object.freeze({
  explore_search: 'explore_listing', explore_listing: 'explore_done',
  sell_setup: 'sell_create', sell_create: 'sell_preview', sell_manage: 'sell_done',
  find_describe: 'find_offers', find_offers: 'find_done',
});
const paths = Object.freeze({ explore: 'explore_search', sell: 'sell_setup', find: 'find_describe' });
const tipIds = new Set(['food', 'services', 'courses']);
const steps = new Set(['welcome', 'skipped', 'explore_done', 'sell_preview', 'sell_done', 'find_done', ...Object.keys(nextStep)]);
const readProgress = (raw) => {
  try {
    const value = JSON.parse(raw);
    if (!steps.has(value?.step)) return null;
    return { step: value.step, tips: Array.isArray(value.tips) ? [...new Set(value.tips.filter((tip) => tipIds.has(tip)))] : [] };
  } catch { return null; }
};

function createOnboardingRoutes({ db, protect }) {
  const router = express.Router();
  const read = (id) => get(db, 'SELECT onboarding_progress FROM users WHERE id = ?', [id]);
  router.use('/onboarding', (_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
  router.get('/onboarding', protect, async (req, res, next) => {
    try { return res.json({ progress: readProgress((await read(req.user.id))?.onboarding_progress) }); }
    catch (error) { return next(error); }
  });

  router.post('/onboarding', protect, async (req, res, next) => {
    const { action, step, choice, tip } = req.body || {};
    if (!['restart', 'skip', 'choose', 'advance', 'created', 'viewed_listing', 'tip'].includes(action)
        || (action === 'choose' && (typeof choice !== 'string' || !Object.hasOwn(paths, choice)))
        || (action === 'advance' && (typeof step !== 'string' || !Object.hasOwn(nextStep, step)))
        || (action === 'tip' && !tipIds.has(tip))) {
      return res.status(422).json({ error: 'Invalid guide action.' });
    }

    try {
      const id = req.user.id;
      const { onboarding_progress: raw } = (await read(id)) || {};
      if (raw === undefined) return res.status(401).json({ error: 'Account not found.' });
      const current = readProgress(raw);
      let target;
      if (action === 'restart') target = { step: 'welcome', tips: [] };
      else if (action === 'skip' && current) target = { ...current, step: 'skipped' };
      else if (action === 'choose' && current?.step === 'welcome') target = { ...current, step: paths[choice] };
      else if (action === 'advance' && current?.step === step) target = { ...current, step: nextStep[step] };
      else if (action === 'created' && ['sell_create', 'sell_preview'].includes(current?.step)) target = { ...current, step: 'sell_manage' };
      else if (action === 'viewed_listing' && ['explore_search', 'explore_listing'].includes(current?.step)) target = { ...current, step: 'explore_done' };
      else if (action === 'tip' && current?.step.startsWith('explore_')) target = { ...current, tips: [...new Set([...current.tips, tip])] };
      if (!target) return res.status(409).json({ progress: current });
      const updated = raw === null
        ? await run(db, 'UPDATE users SET onboarding_progress = ? WHERE id = ? AND onboarding_progress IS NULL', [JSON.stringify(target), id])
        : await run(db, 'UPDATE users SET onboarding_progress = ? WHERE id = ? AND onboarding_progress = ?', [JSON.stringify(target), id, raw]);
      if (updated.changes !== 1) return res.status(409).json({ progress: readProgress((await read(id))?.onboarding_progress) });
      return res.json({ progress: target });
    } catch (error) { return next(error); }
  });
  return router;
}

module.exports = { createOnboardingRoutes, initialOnboarding };

'use strict';
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { setTimeout: wait } = require('node:timers/promises');
const { checkPublicCatalogs } = require('../rifKANDI-backend/scripts/publicCatalogChecks.cjs');
const { EDGE_BLOCKED, summarizeFailures, monitorHeaders, expectMonitorHttp200 } = require('../rifKANDI-backend/scripts/monitorHttp.cjs');

const site = 'https://www.rifkando.com';
const api = 'https://api.rifkando.com';
const checks = {
  api: [api + '/health', 'Check Railway service logs and API routing.'],
  storefront: [site + '/', 'Check Cloudflare Worker deployment and security events for runner blocks.'],
  catalog: [null, 'Check the affected marketplace APIs in Railway logs and check Neon availability and connections.'],
};
async function probe(kind, request = fetch) {
  if (kind === 'catalog') return checkPublicCatalogs({ apiOrigin: api, browserOrigin: site, request });
  const json = kind !== 'storefront';
  const url = checks[kind][0];
  const r = await request(url, { headers: monitorHeaders({ Accept: json ? 'application/json' : 'text/html', ...(json && { Origin: site }) }), redirect: 'error', signal: AbortSignal.timeout(12000) });
  expectMonitorHttp200(kind, r);
  if (!json) {
    assert.match(r.headers.get('content-type') || '', /text\/html/i);
    assert.match(await r.text(), /<[^>]+\bid=["']root["']/i, 'Missing app shell');
    return;
  }
  assert.equal(r.headers.get('access-control-allow-origin'), site, 'Unexpected CORS origin');
  const data = await r.json();
  assert.equal(data.status, 'ok', 'Unexpected API health');
}

async function sampleStatus(check, pause = () => wait(10000)) {
  const errors = [];
  for (let i = 0; i < 2; i++) {
    try { await check(); return null; }
    catch (e) { errors.push(e); if (!i) await pause(); }
  }
  const failure = summarizeFailures(errors);
  return { blocked: failure.code === EDGE_BLOCKED, message: errors.at(-1).message === errors[0].message
    ? errors[0].message.slice(0, 500) : failure.message.slice(0, 500) };
}

const sample = async (check, pause) => (await sampleStatus(check, pause))?.message ?? null;

function gh(args) {
  return execFileSync('gh', args, { encoding: 'utf8', timeout: 20000 }).trim();
}
function openBotIssues(repo) {
  // Read the REST list, not the eventually indexed search endpoint.
  const path = 'repos/' + repo + '/issues?state=open&per_page=100&_ts=' + Date.now();
  return JSON.parse(gh(['api','--paginate','--slurp',path])).flat()
    .filter(i => !i.pull_request && i.user?.login === 'github-actions[bot]');
}
function reconcile(kind, failure, drill = false, blocked = false) {
  const repo = process.env.GITHUB_REPOSITORY;
  const owner = process.env.GITHUB_REPOSITORY_OWNER;
  const url = 'https://github.com/' + repo + '/actions/runs/' + process.env.GITHUB_RUN_ID;
  const title = (drill ? '[TEST ONLY ' + process.env.GITHUB_RUN_ID + '] ' : '') + (blocked ? '[monitor blocked] ' : '[uptime] ') + kind;
  const issues = openBotIssues(repo);
  const issue = issues.find(i => i.title === title);
  if (failure && !issue) {
    gh(['issue','create','--repo',repo,'--assignee',owner,'--title',title,'--body',
      (drill ? 'Test only. No production request failed.\n\n' : '') +
      (blocked ? 'Cloudflare blocked both probes. Customer availability is unknown: ' : 'Two consecutive checks failed: ') +
      failure + '\n\n' + (blocked ? 'Look up the Ray ID in Cloudflare Security Events.' : checks[kind][1]) + '\n\nRun: ' + url]);
    return 'opened';
  }
  if (!failure && issue) {
    gh(['issue','close',String(issue.number),'--repo',repo,'--comment',(drill ? 'Test recovery' : 'Recovered') + ': ' + kind + ' check passed. ' + url]);
    return 'closed';
  }
  return 'unchanged';
}
async function main() {
  const mode = process.env.MODE;
  if (mode === 'drill') {
    const mock = fail => async url => {
      const key = new URL(url).pathname.split('/').at(-1);
      const body = fail && key === 'services' ? { success: true, services: null } : { success: true, [key]: [] };
      return Response.json(body, { headers: { 'access-control-allow-origin': site } });
    };
    const bad = () => probe('catalog', mock(true));
    const good = () => probe('catalog', mock(false));
    const failure = await sample(bad, async () => {});
    assert.equal(failure, 'Services: Invalid services response');
    assert.equal(reconcile('catalog',failure,true),'opened');
    const repo = process.env.GITHUB_REPOSITORY;
    const title = '[TEST ONLY ' + process.env.GITHUB_RUN_ID + '] [uptime] catalog';
    for (let i = 0; i < 8 && !openBotIssues(repo).some(issue => issue.title === title); i++) await wait(3000);
    assert.ok(openBotIssues(repo).some(issue => issue.title === title), 'New drill issue not visible yet');
    assert.equal(reconcile('catalog',failure,true),'unchanged');
    assert.equal(reconcile('catalog',await sample(good),true),'closed');
    // Retire leftover bot-created drill tickets, never live incidents.
    for (const issue of openBotIssues(repo)) {
      if (/^\[TEST ONLY \d+\] \[uptime\] catalog$/.test(issue.title) && issue.title !== title)
        gh(['issue','close',String(issue.number),'--repo',repo,'--comment','Superseded test drill. No production outage.']);
    }
    console.log('Drill passed: one incident opened, duplicate suppressed, recovery posted.');
    return;
  }
  const kinds = {basic:['api','storefront'],catalog:['catalog'],all:Object.keys(checks)}[mode];
  assert.ok(kinds, 'Unknown monitor mode');
  for (const kind of kinds) {
    try {
      const failure = await sampleStatus(() => probe(kind));
      if (failure?.blocked) {
        console.warn(kind, 'Public verification blocked by Cloudflare:', failure.message, reconcile(kind, failure.message, false, true));
        process.exitCode ||= 2;
      } else {
        console.log(kind, failure?.message || 'OK', reconcile(kind, failure?.message));
        if (failure) process.exitCode = 1;
        else reconcile(kind, null, false, true);
      }
    } catch (e) { console.error(kind, e.message); process.exitCode = 1; }
  }
}
module.exports = {probe, sample, sampleStatus};
if (require.main === module) main().catch(e => { console.error(e.message); process.exitCode = 1; });

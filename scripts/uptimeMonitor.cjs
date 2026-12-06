'use strict';
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { setTimeout: wait } = require('node:timers/promises');
const { checkPublicCatalogs } = require('../rifKANDI-backend/scripts/publicCatalogChecks.cjs');
const { monitorUserAgent, expectMonitorHttp200 } = require('../rifKANDI-backend/scripts/monitorHttp.cjs');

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
  const r = await request(checks[kind][0], { headers: { Accept: json ? 'application/json' : 'text/html', 'User-Agent': monitorUserAgent, ...(json && { Origin: site }) }, redirect: 'error', signal: AbortSignal.timeout(12000) });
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

async function sample(check, pause = () => wait(10000)) {
  for (let i = 0; i < 2; i++) {
    try { await check(); return null; }
    catch (e) { if (i) return e.message.slice(0,500); await pause(); }
  }
}

function gh(args) {
  return execFileSync('gh', args, { encoding: 'utf8', timeout: 20000 }).trim();
}
function openBotIssues(repo) {
  // Read the REST list, not the eventually indexed search endpoint.
  const path = 'repos/' + repo + '/issues?state=open&per_page=100&_ts=' + Date.now();
  return JSON.parse(gh(['api','--paginate','--slurp',path])).flat()
    .filter(i => !i.pull_request && i.user?.login === 'github-actions[bot]');
}
function reconcile(kind, failure, drill = false) {
  const repo = process.env.GITHUB_REPOSITORY;
  const owner = process.env.GITHUB_REPOSITORY_OWNER;
  const url = 'https://github.com/' + repo + '/actions/runs/' + process.env.GITHUB_RUN_ID;
  const title = (drill ? '[TEST ONLY ' + process.env.GITHUB_RUN_ID + '] ' : '') + '[uptime] ' + kind;
  const issues = openBotIssues(repo);
  const issue = issues.find(i => i.title === title);
  if (failure && !issue) {
    gh(['issue','create','--repo',repo,'--assignee',owner,'--title',title,'--body',
      (drill ? 'Test only. No production request failed.\n\n' : '') + 'Two consecutive checks failed: ' + failure + '\n\n' + checks[kind][1] + '\n\nRun: ' + url]);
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
      const failure = await sample(() => probe(kind));
      console.log(kind, failure || 'OK', reconcile(kind, failure));
      if (failure) process.exitCode = 1;
    } catch (e) { console.error(kind, e.message); process.exitCode = 1; }
  }
}
module.exports = {probe, sample};
if (require.main === module) main().catch(e => { console.error(e.message); process.exitCode = 1; });

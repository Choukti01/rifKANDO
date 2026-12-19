// Supply a short-lived webmasters.readonly OAuth token via the environment, never in Git.
// Usage: node scripts/searchPerformance.mjs [last-complete-YYYY-MM-DD]
import {electronics,rifPath} from '../src/components/seo/discoveryHtml.js';
import { sectionRoutes } from '../src/components/seo/sectionLocales.js';
import { marketplaceGuidePaths } from '../src/components/seo/marketplaceGuideHtml.js';

const day = 86400000;
const date = ms => new Date(ms).toISOString().slice(0,10);
const last = (process.argv[2]!=='--plan' && process.argv[2]) || date(Date.now()-4*day);
const end = Date.parse(last+'T00:00:00Z');
if(!Number.isFinite(end)||date(end)!==last) throw Error('Expected YYYY-MM-DD');
const token=process.env.GSC_ACCESS_TOKEN;
const site=encodeURIComponent('sc-domain:rifkando.com');
const routes=[...sectionRoutes.map(r=>r.path),...marketplaceGuidePaths,rifPath,...Object.values(electronics).map(([path])=>path)];
const monitored='^https://www[.]rifkando[.]com('+routes.join('|')+')/?$';
async function query(startDate,endDate,dimensions=[],filter=false){
  const response=await fetch('https://www.googleapis.com/webmasters/v3/sites/'+site+'/searchAnalytics/query',{
    method:'POST',redirect:'error',headers:{authorization:'Bearer '+token,'content-type':'application/json'},
    body:JSON.stringify({startDate,endDate,dimensions,type:'web',dataState:'final',rowLimit:1000,
      ...(filter?{dimensionFilterGroups:[{filters:[{dimension:'page',operator:'includingRegex',expression:monitored}]}]}:{})})
  });
  if(!response.ok) throw Error('Search Console HTTP '+response.status+'; check token and domain property access');
  const {rows=[]}=await response.json();
  return rows.map(({keys,clicks,impressions,ctr,position})=>({keys,clicks,impressions,ctrPercent:+(ctr*100).toFixed(2),position:+position.toFixed(2)}));
}
async function period(stop){
  const from=date(stop-27*day),to=date(stop);
  if(process.argv.includes('--plan')) return {from,to,routes};
  if(!token) throw Error('GSC_ACCESS_TOKEN required; use a temporary read-only token');
  return {from,to,site:await query(from,to),countries:await query(from,to,['country']),
    sectionsAndGuides:await query(from,to,['page'],true),topPages:(await query(from,to,['page'])).slice(0,25)};
}
console.log(JSON.stringify({previous:await period(end-28*day),current:await period(end)},null,2));

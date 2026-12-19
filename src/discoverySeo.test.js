import { afterEach,expect,it,vi } from 'vitest';
import worker from './cloudflareWorker';
import { electronics,rifPath } from './components/seo/discoveryHtml';
const origin='https://www.rifkando.com';
const read=path=>worker.fetch(new Request(origin+path),{});
const catalog=count=>vi.stubGlobal('fetch',vi.fn(async()=>Response.json({products:Array.from({length:count},(_,i)=>({
  id:i+1,title:'<img onerror=bad>',price:149.5,stock:1,status:'published',category:'electronics'
}))})));
afterEach(()=>vi.unstubAllGlobals());

it('serves a Tarifact directory without claiming untranslated pages',async()=>{
  const html=await (await read(rifPath)).text();
  expect(html).toContain('lang="rif"');
  expect(html).toContain('Afit');
  expect(html).not.toContain('FINDit');
  expect(html).toContain('/food-market?lang=rif');
});
it.each(Object.entries(electronics))('localizes active inventory for %s',async(lang,[path,title])=>{
  catalog(3);
  const html=await (await read(path)).text();
  expect(html).toContain('<h1>'+title+'</h1>');
  expect(html).toContain('lang="'+lang+'"');
  expect(html).toContain('href="/product/3"');
  expect(html).not.toContain('<img onerror');
  expect(html).toContain('rel="canonical" href="'+origin+path+'"');
  for(const [code,[slug]] of Object.entries(electronics))expect(html).toContain('hreflang="'+code+'" href="'+origin+slug+'"');
  expect(await (await read('/sitemap.xml')).text()).toContain(origin+path+'</loc>');
});
it('distinguishes sparse inventory from an outage',async()=>{
  catalog(2);
  const sparse=await read('/fr/electronique');
  expect(sparse.status).toBe(302);
  expect(sparse.headers.get('location')).toBe(origin+'/fr/produits');
  expect(await (await read('/sitemap.xml')).text()).not.toContain('/fr/electronique');
  vi.stubGlobal('fetch',vi.fn().mockRejectedValue(Error('offline')));
  expect((await read('/fr/electronique')).status).toBe(503);
});

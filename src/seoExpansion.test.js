import {afterEach,expect,it,vi} from 'vitest';
import worker from './cloudflareWorker';
import {marketplaceGuides} from './components/seo/marketplaceGuideCopy';
const origin='https://www.rifkando.com';
const shell='<html><head><title>Home</title><meta name="description"><link rel="canonical"></head><body><div id="root"></div></body></html>';
const read=async path=>(await worker.fetch(new Request(origin+path),{ASSETS:{fetch:async()=>new Response(shell,{headers:{'Content-Type':'text/html'}})}})).text();
afterEach(()=>vi.unstubAllGlobals());

it.each(['nl','de','es'])('links all sections and translations in %s',async lang=>{
 const html=await read(marketplaceGuides[lang].path);
 expect(html).toContain('<html lang="'+lang+'"');
 for(const guide of Object.values(marketplaceGuides))expect(html).toContain('href="'+origin+guide.path+'"');
 for(const section of ['products','courses','services','food-market','findit']) expect(html).toContain('href="/'+section+'"');
});

it.each(['service','course'])('only emits public %s metadata',async kind=>{
 const item={id:7,status:'published',title:'Art & Design',description:'<b>Studio</b>',lessons:[{video_url:'SECRET'}],email:'SECRET'};
 vi.stubGlobal('fetch',vi.fn(async()=>Response.json({[kind]:item})));
 const html=await read('/'+kind+'/7');
 expect(html).toContain('Art &amp; Design</h1>');
 expect(html).not.toContain('SECRET');
 expect(html).not.toContain('<b>Studio</b>');
 item.status='draft';
 const hidden=await read('/'+kind+'/7');
 expect(hidden).not.toContain('Studio');
 expect(hidden).toContain('noindex');
});

it('paginates and deduplicates sellers without exposing drafts',async()=>{
 vi.stubGlobal('fetch',vi.fn(async url=>{
   const key=new URL(url).pathname.split('/').pop();
   const page=Number(new URL(url).searchParams.get('page'));
   return Response.json({[key]:[{id:page,title:'Art',seller_id:6,seller_name:'Artist',status:'published'},{id:9,status:'draft'}],pagination:key==='products'?{totalPages:2}:{hasNextPage:page===1}});
 }));
 const xml=await read('/sitemap.xml');
 for(const kind of ['course','service','product']) expect(xml).toContain('/'+kind+'/2</loc>');
 expect(xml.split('/profile/6</loc>')).toHaveLength(2);
 expect(xml).not.toContain('/9</loc>');
});

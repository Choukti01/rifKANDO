import { SEO_ORIGIN, DEFAULT_SEO_IMAGE } from './seoConfig.js';

// Allowlist public fields. Never serialize a lesson, transfer or service request.
export function listingMetadata(kind,item) {
  if (!item || item.status!=='published' || !item.title?.trim() || !/^[1-9]\d*$/.test(String(item.id))) return null;
  const course=kind==='course';
  const path='/'+kind+'/'+item.id;
  const heading=item.title.trim();
  const name=course?item.instructor_name:item.provider?.name;
  const description=String(item.description||heading).replace(/\s+/g,' ').trim().slice(0,160);
  const media=item.media?.find(m=>m.media_type==='image')?.media_url || item.image;
  const image=typeof media==='string' && /^https:\/\//.test(media)?media:DEFAULT_SEO_IMAGE;
  const schema=[{'@context':'https://schema.org','@type':course?'Course':'Service',
    name:heading,description,url:SEO_ORIGIN+path,image,
    ...(name?{provider:{'@type':'Person',name}}:{})}];
  return {path,heading,title:heading+(name?' · '+name:'')+' | rifKANDO',description,image,type:'website',schema};
}

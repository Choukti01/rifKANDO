import SeoHead from './SeoHead';
import { listingMetadata } from './listingMetadata';

export default function ListingSeo({kind,item,id}) {
  const meta=listingMetadata(kind,item);
  if (!meta || String(id)!==String(item.id)) return null;
  return <SeoHead path={meta.path} title={meta.title} description={meta.description} image={meta.image} jsonLd={meta.schema}/>;
}

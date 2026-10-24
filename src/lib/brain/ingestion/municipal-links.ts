import {parse,type DefaultTreeAdapterMap} from 'parse5';
import {ingestUrl,type IngestSource} from './policy';
// Bounded public HTML discovery for sites with missing/broken sitemaps. No JS,
// forms, subdomains, query variants, fragments or inferred URL construction.
export function municipalLinks(html:string, base:string, source:IngestSource) {
  if(Buffer.byteLength(html)>2_000_000) throw Error('INGEST_SIZE');
  type Node=DefaultTreeAdapterMap['node'];
  const links=new Set<string>();
  function visit(n:Node, main=false, depth=0) {
    if(depth>80) throw Error('SOURCE_EXTRACTION_LIMIT');
    if('tagName' in n) {
      if(['script','style','form','footer','header'].includes(n.tagName)) return;
      main ||= n.tagName==='main' || n.attrs.some(a=>a.name==='role'&&a.value==='main');
      if(main && n.tagName==='a') {
        const raw=n.attrs.find(a=>a.name==='href')?.value;
        if(raw && !raw.startsWith('#')) {
          try {
            const u=new URL(raw,base);
            if(u.search) return;
            u.hash='';
            links.add(ingestUrl(u.href,source,'page'));
          } catch { /* Invalid, private or unapproved targets never enter the frontier. */ }
          if(links.size>1000) throw Error('INGEST_LINK_LIMIT');
        }
      }
    }
    if('childNodes' in n) for(const child of n.childNodes) visit(child,main,depth+1);
  }
  visit(parse(html));
  return [...links].map(url=>({url,lastmod:null}));
}

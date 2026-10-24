import { municipalPageSelection } from "./municipal-sources";
import { parse, type DefaultTreeAdapterMap } from 'parse5';
import { lastmod } from './policy';
export const selectionVersion=1;
// Publisher route taxonomy, not generated answers or a claim of semantic duplication.
export function classifyPage(url: string) {
  const municipal=municipalPageSelection(url);
  if(municipal) return municipal;
  const u=new URL(url);
  if(u.origin!=='https://www.suomi.fi') return {category:'guidance',outcome:'collect',reason:'approved-source'};
  const path=u.pathname.split('/').filter(Boolean);
  if(['palvelut','service','services','organisaatio','organization','organisation'].includes(path[0])) return {category:'directory',outcome:'review',reason:'structured-service-coverage-review'};
  if(['kansalaiselle','citizen','medborgare','yritykselle','company','foretag','oppaat','guides','guider','ohjeet-ja-tuki','instructions-and-support','anvisningar-och-stod','valtuudet','fullmakter','e-authorizations'].includes(path[0])) return {category:'guidance',outcome:'collect',reason:'public-guidance'};
  if(['uutiset','news','nyheter'].includes(path[0])) return {category:'news',outcome:'review',reason:'dated-news-relevance-review'};
  return {category:'other',outcome:'review',reason:'page-purpose-review'};
}
export function reportedPageUpdate(html: string, now=new Date()): Date|null {
  // Only explicit publisher modification metadata, never arbitrary dates in prose.
  // HTTP Last-Modified and sitemap hints are recorded separately, not promoted here.
  type Node=DefaultTreeAdapterMap['node'];
  const dates: Date[]=[];
  function visit(n: Node, depth=0) {
    if(depth>80) throw Error('SOURCE_EXTRACTION_LIMIT');
    if('tagName' in n && n.tagName==='meta') {
      const get=(key:string)=>n.attrs.find(a=>a.name===key)?.value;
      if(['article:modified_time','og:updated_time','datemodified'].includes((get('property')??get('name')??'').toLowerCase())) {
        const date=lastmod(get('content'));
        if(date && +date<=+now) dates.push(date);
      }
    }
    if('childNodes' in n) for(const child of n.childNodes) visit(child,depth+1);
  }
  visit(parse(html));
  if(!dates.length || dates.some(d=>+d!==+dates[0])) return null;
  return dates[0];
}
export function compareSourceFreshness(a:Date|null,b:Date|null): 'newer'|'older'|'same'|'unknown' {
  if(!a||!b) return 'unknown';
  return +a>+b?'newer':+a<+b?'older':'same';
}

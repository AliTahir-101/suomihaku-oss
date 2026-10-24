import {canonicalCriteriaPlan, type CriteriaPlan} from "./criteria-plan";
import {capability,semanticCatalogueVersion} from "./semantic-catalogue";
export const semanticFields=["concept","operation","direction","areas","year","detail","limit","timeComparison","rankBy"] as const;
export const constraintFields=["need",...semanticFields] as const;
export function checkedSemanticConstraints(raw:unknown):CriteriaPlan {
 const r=raw as {criteria:Record<string,unknown>[]};
 if(!r || Object.keys(r).join()!=="criteria" || !Array.isArray(r.criteria) || r.criteria.some(c=>!c || Object.keys(c).sort().join()!==[...constraintFields].sort().join()))throw Error("SEMANTIC_CONSTRAINTS");
 return canonicalCriteriaPlan({version:semanticCatalogueVersion,goal:"Independent current request constraints",criteria:r.criteria.map((c,i)=>({...c,needIndex:i+1,query:"",finnishQuery:""}))});
}
export function semanticSignature(plan:CriteriaPlan):string[] {
 const numerical=new Set<string>(), other:string[]=[];
 for(const c of plan.criteria){
  const card=capability(c.concept);
  // Compare execution meaning, not optional captions or ignored query strings.
  // Source selection still checks the original user question independently.
  if(c.concept==="unmapped" || card?.scope==="text"){
   other.push(JSON.stringify([c.concept,c.operation,[...c.areas].sort()]));continue;
  }
  const named=c.operation==="compare"&&c.areas.length>0;
  const direction=card?.metric ? (named&&c.direction==="none"?"lowest":c.direction) : c.concept==="migration.origins"?c.direction:"none";
  const limit=card?.metric || c.concept==="migration.origins" ? (named&&c.limit>=c.areas.length?"all-named":c.limit) : "unused";
  const scopes=named?c.areas.map(a=>[a]):[[...c.areas].sort()];
  for(const areas of scopes) numerical.add(JSON.stringify([c.concept,c.operation,areas,c.year,c.concept.startsWith("housing.")?c.detail:"",direction,limit,c.timeComparison,c.rankBy]));
 }
 return [...numerical,...other].sort();
}
export function sameSemanticConstraints(proposed:CriteriaPlan,expected:CriteriaPlan){
 return JSON.stringify(semanticSignature(proposed))===JSON.stringify(semanticSignature(expected));
}

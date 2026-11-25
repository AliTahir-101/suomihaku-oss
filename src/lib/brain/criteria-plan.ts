import { capability, semanticCatalogueVersion } from "./semantic-catalogue";
import places from "../weather/places-2026.json" with { type: "json" };
export type Criterion = {
  needIndex: number;
  need: string;
  concept: string;
  operation: "compare" | "rank" | "explain";
  direction: "lowest" | "highest" | "none";
  areas: string[];
  year: string;
  detail: string;
  limit: number;
  timeComparison: "same-period" | "previous-year";
  rankBy: "value" | "change" | "percent-change";
  query: string;
  finnishQuery: string;
};
export type CriteriaPlan = {
  version: typeof semanticCatalogueVersion;
  goal: string;
  criteria: Criterion[];
};
function readCriteriaPlan(raw: unknown): CriteriaPlan {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("CRITERIA_PLAN");
  const p = raw as CriteriaPlan;
  if (
    Object.keys(p).sort().join() !== "criteria,goal,version" ||
    p.version !== semanticCatalogueVersion ||
    typeof p.goal !== "string" ||
    !p.goal.trim() ||
    p.goal.length > 180 ||
    !Array.isArray(p.criteria) ||
    !p.criteria.length ||
    p.criteria.length > 4
  )
    throw Error("CRITERIA_PLAN");
  for (const c of p.criteria) {
    if (
      !c ||
      Object.keys(c).sort().join() !==
        "areas,concept,detail,direction,finnishQuery,limit,need,needIndex,operation,query,rankBy,timeComparison,year" ||
      !Number.isInteger(c.needIndex) ||
      c.needIndex < 1 ||
      c.needIndex > p.criteria.length ||
      typeof c.need !== "string" ||
      !c.need.trim() ||
      c.need.length > 160 ||
      typeof c.concept !== "string" ||
      (c.concept !== "unmapped" && !capability(c.concept)) ||
      !["compare", "rank", "explain"].includes(c.operation) ||
      !["lowest", "highest", "none"].includes(c.direction) ||
      !["same-period", "previous-year"].includes(c.timeComparison) ||
      !["value", "change", "percent-change"].includes(c.rankBy) ||
      !Number.isInteger(c.limit) ||
      c.limit < 1 ||
      c.limit > 20 ||
      !Array.isArray(c.areas) ||
      c.areas.length > 4 ||
      new Set(c.areas).size !== c.areas.length ||
      c.areas.some((a) => !places.some((p) => p.code === a)) ||
      typeof c.year !== "string" ||
      !/^(latest|20\d{2}(Q[1-4])?)$/.test(c.year) ||
      [c.detail, c.query, c.finnishQuery].some(
        (v) => typeof v !== "string" || v.length > 160 || /[\x00-\x1f]/.test(v),
      )
    )
      throw Error("CRITERIA_PLAN");
  }
  if (new Set(p.criteria.map((c) => c.needIndex)).size !== p.criteria.length)
    throw Error("MISSING_REQUIREMENT");
  return structuredClone(p);
}
export function checkedCriteriaPlan(raw: unknown): CriteriaPlan {
  const p = readCriteriaPlan(raw);
  const bindings = p.criteria
    .filter((c) => c.concept !== "unmapped" && c.concept !== "guidance.saved")
    .map((c) =>
      JSON.stringify([c.concept, [...c.areas].sort(), c.year, c.detail]),
    );
  if (new Set(bindings).size !== bindings.length)
    throw Error("DUPLICATE_CRITERION");
  // An aggregate comparison plus its per-place parts would ask for the same
  // data twice and can distort semantic repair. Reject overlap before auditing.
  for (let i=0; i<p.criteria.length; i++) for(let j=i+1; j<p.criteria.length; j++) {
    const a=p.criteria[i], b=p.criteria[j];
    if (a.concept === "unmapped" || a.concept === "guidance.saved") continue;
    if (a.concept===b.concept && a.operation===b.operation && a.year===b.year && a.detail===b.detail && a.direction===b.direction && a.timeComparison===b.timeComparison && a.rankBy===b.rankBy && a.areas.some(place=>b.areas.includes(place))) throw Error("OVERLAPPING_CRITERION");
  }
  return structuredClone(p);
}

// Remove only redundant comparison calls whose places are already covered by
// existing calls with identical execution options. Never widen a query's scope:
// that could change latest-period selection, row limits or coverage reporting.
export function canonicalCriteriaPlan(raw: unknown): CriteriaPlan {
  const p = readCriteriaPlan(raw);
  const groups = new Map<string, Criterion[]>();
  for (const c of p.criteria) {
    const card=capability(c.concept);
    const key = c.operation === "compare" && c.areas.length && card && card.scope !== "text"
      ? JSON.stringify([c.concept,c.operation,c.year,c.detail,c.direction,c.limit,c.timeComparison,c.rankBy])
      : "separate:" + c.needIndex;
    const group=groups.get(key)??[]; group.push(c); groups.set(key,group);
  }
  const retained = new Set<Criterion>();
  for (const group of groups.values()) {
    const covered = new Set<string>();
    for(const c of [...group].sort((a,b)=>a.areas.length-b.areas.length)) {
      if(c.areas.length && c.areas.every(a=>covered.has(a))) continue;
      retained.add(c); c.areas.forEach(a=>covered.add(a));
    }
  }
  return checkedCriteriaPlan({...p,criteria:p.criteria.filter(c=>retained.has(c)).map((c,i)=>({...c,needIndex:i+1}))});
}

// Semantic coverage for verification only. This never changes read scopes,
// latest-period selection, limits, source accounting or returned evidence.
export function criteriaCoverageGroups(plan: CriteriaPlan) {
 const groups=new Map<string,{concept:string;unit:string;year:string;detail:string;operation:string;direction:string;timeComparison:string;rankBy:string;limit:number;places:string[];criteria:number[]}>();
 for(const c of plan.criteria){
  const card=capability(c.concept);
  const key=JSON.stringify([c.concept,c.operation,c.year,c.detail,c.direction,c.timeComparison,c.rankBy,c.limit,card?.scope==="text"?c.needIndex:null]);
  const entry=groups.get(key)??{concept:c.concept,unit:card?.unit??"",year:c.year,detail:c.detail,operation:c.operation,direction:c.direction,timeComparison:c.timeComparison,rankBy:c.rankBy,limit:c.limit,places:[],criteria:[]};
  entry.places=[...new Set([...entry.places,...c.areas.map(code=>{const p=places.find(x=>x.code===code)!;return code+" "+p.name+" / "+p.nameSv;})])];
  entry.criteria.push(c.needIndex);groups.set(key,entry);
 }
 return [...groups.values()];
}

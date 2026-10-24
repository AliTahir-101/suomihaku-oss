import { semanticCatalogue, capability } from "./semantic-catalogue";
import type { CriteriaPlan, Criterion } from "./criteria-plan";
import type { BrainLanguage } from "./answer";

// Reviewed measure terminology, never questions, answers, values or SQL.
// Shared family terms deliberately keep incompatible measures ambiguous.
const terminology: Record<string, { family?: string; shared?: string[]; terms: string[]; conjunctions?: string[][] }> = {
  "housing.rent": { family:"rent", shared:["rent","rents","vuokr","kuukausivuokr","hyra","hyror","аренд"], terms:["per square metre","per square meter","per m2","€/m2","eur/m2","neliövuokr","keskineliövuokr","neliömetr","kvadratmeter","квадратный метр","квадратного метра"] },
  "housing.distribution": { family:"rent", shared:["rent","rents","vuokr","kuukausivuokr","hyra","hyror","аренд"], terms:["median rent","median monthly rent","rent quartiles","vuokran mediaani","mediaanivuokra","vuokrien mediaani","vuokrakvartiilit","medianhyra","hyreskvartiler","медианная аренда","медианная арендная","медиану аренды","квартили аренды"], conjunctions:[["vuokr","mediaan"],["kuukausivuokr","mediaan"],["аренд","медианн"],["аренд","квартил"]] },
  "weather.mean": {family:"temperature",shared:["temperature","lämpötila","temperatur","температур"],terms:["mean temperature","average temperature","warmer","warmest","keskilämpötila","lämpimämpi","lämpimin","medeltemperatur","varmare","varmast","средняя температура","среднюю температуру","теплее"]},
  "weather.minimum": {family:"temperature",shared:["temperature","lämpötila","temperatur","температур"],terms:["minimum temperature","lowest temperature","alin lämpötila","minimilämpötila","lägsta temperatur","minimitemperatur","минимальная температура","минимальную температуру"]},
  "weather.maximum": {family:"temperature",shared:["temperature","lämpötila","temperatur","температур"],terms:["maximum temperature","highest temperature","ylin lämpötila","maksimilämpötila","högsta temperatur","maxtemperatur","максимальная температура","максимальную температуру"]},
  "weather.frost": {terms:["frost","freezing days","pakkas","frostdag","замороз","морозн"]},
  "weather.precipitation": {terms:["precipitation","rainfall","sademäär","nederbörd","осадк"]},
  "weather.sunshine": {terms:["sunshine","sunny","auringonpaiste","aurinkoi","solsken","solig","soltimmar","солнеч"]},
  "employment.rates": {terms:["employment rate","unemployment rate","työllisyysaste","työttömyysaste","sysselsättningsgrad","arbetslöshetsgrad","уровень занятости","уровень безработицы"]},
  "jobs.prospects": {terms:["job prospects","find work","find a job","työllistymismahdollis","saada töitä","jobbutsikter","hitta arbete","найти работу","перспективы работы"]},
  "population.total": {terms:["population","residents","inhabitants","väkiluku","asukasmäär","folkmängd","befolkning","invånare","населени","жител"]},
  "population.age": {terms:["age groups","age distribution","age structure","ikäryhm","ikäjakauma","ikärakenn","åldersgrupp","åldersfördelning","åldersstruktur","возрастн"]},
  "migration.origins": {terms:["immigration","migration","countries of departure","previous country of residence","previous countries of residence","maahanmuut","lähtömaa","lähtömai","entinen asuinmaa","entiset asuinmaat","aiempi asuinmaa","invandring","utflyttningsland","tidigare bosättningsland","иммиграци","миграци","страны отъезда","предыдущая страна проживания","предыдущие страны проживания","предыдущих стран проживания"], conjunctions:[["aiemp","asuinma"],["aiemm","asuinma"],["entis","asuinma"]]},
  "safety.crime": {terms:["crime","offences","theft","robbery","assault","rikos","rikok","brott","преступлен","краж"]},
  "transport.accidents": {terms:["road accidents","traffic accidents","liikenneonnettom","trafikolyck","дорожные аварии","дтп"]},
};
// Qualifiers are meaningful only inside an established measure family. A bare
// "mean" must never choose temperature for a new, unrelated question.
const qualifiers: Record<string, string[]> = {
  "weather.mean": ["annual mean", "average", "mean", "vuosikeskiarvo", "keskiarvo", "årsmedel", "medelvärde", "среднегодов", "средн"],
  "weather.minimum": ["minimum", "minimi", "minimivärde", "минимальн"],
  "weather.maximum": ["maximum", "maksimi", "maximivärde", "максимальн"],
  "housing.distribution": ["median", "quartile", "mediaani", "kvartiili", "kvartil", "медиан", "квартил"],
};
const normalize = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu,"").toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
function mentions(text: string, term: string) {
  const parts=normalize(term).split(" ");
  const words=normalize(text).split(" ");
  return words.some((_,i)=>parts.every((p,j)=>words[i+j]===p || (p.length>=5 && words[i+j]?.startsWith(p))));
}
export type MeasureSelection = { ids: string[]; ambiguous: string[][]; matched: string[] };
function retrieve(text: string, contextFamilies: string[] = []): MeasureSelection {
  const strong = new Set<string>(), weak = new Set<string>();
  for (const card of semanticCatalogue) {
    if(card.scope === "text") continue;
    const entry=terminology[card.id];
    if([...card.labels, ...(entry?.terms ?? [])].some(t=>mentions(text,t)) || entry?.conjunctions?.some(terms=>terms.every(t=>mentions(text,t))))strong.add(card.id);
    if(entry?.shared?.some(t=>mentions(text,t)))weak.add(card.id);
  }
  const activeFamilies = new Set([...contextFamilies, ...[...strong, ...weak].map(id => terminology[id]?.family).filter((f): f is string => !!f)]);
  for (const [id, terms] of Object.entries(qualifiers)) {
    if (activeFamilies.has(terminology[id].family!) && terms.some(t => mentions(text, t))) strong.add(id);
  }
  const ambiguous: string[][]=[];
  const families=new Set(Object.values(terminology).map(t=>t.family).filter(Boolean));
  for(const family of families){
    const members=Object.keys(terminology).filter(id=>terminology[id].family===family);
    const explicit=members.filter(id=>strong.has(id));
    if(explicit.length) { for(const id of members) if(!strong.has(id))weak.delete(id); }
    else if(members.filter(id=>weak.has(id)).length>1)ambiguous.push(members);
  }
  const matched=[...new Set([...strong,...weak])];
  return {ids:[...matched,"guidance.saved"],ambiguous,matched};
}
export function shortlistMeasures(question: string, previous?: CriteriaPlan, recentRequests: string[] = []): MeasureSelection {
  const prior=previous?.criteria.map(c=>c.concept).filter(id=>!!capability(id)) ?? [];
  const recovered=recentRequests.length ? retrieve(recentRequests.at(-1)!) : undefined;
  const families=[...new Set([...prior,...(recovered?.matched??[])].map(id=>terminology[id]?.family).filter((f): f is string=>!!f))];
  const current=retrieve(question, families.length===1 ? families : []);
  // A place/year-only follow-up retains the last measured subject. An explicit
  // measure in the current request supplies its own candidate set.
  if(current.matched.length) {
    // A broad family mention in a follow-up does not erase its one established
    // measure. Explicit new statistic qualifiers still win in retrieve().
    for (const group of [...current.ambiguous]) {
      const retained = [...new Set(prior.filter(id => group.includes(id)))];
      if (retained.length !== 1) continue;
      current.ids = current.ids.filter(id => !group.includes(id) || id === retained[0]);
      current.matched = current.matched.filter(id => !group.includes(id) || id === retained[0]);
      current.ambiguous = current.ambiguous.filter(g => g !== group);
    }
    return current;
  }
  return {ids:[...new Set([...prior,...(recovered?.ids??[]),"guidance.saved"])],ambiguous:recovered?.ambiguous??[],matched:[]};
}
export class MeasureClarification extends Error {
  constructor(public readonly options: string[]) { super("MEASURE_CLARIFICATION"); }
}
export function checkMeasureSelection(c: Criterion, selection: MeasureSelection) {
  if(c.concept === "unmapped" || c.concept === "guidance.saved")return;
  if(!selection.ids.includes(c.concept))throw Error("MEASURE_OUTSIDE_SHORTLIST");
  const ambiguity=selection.ambiguous.find(group=>group.includes(c.concept));
  if(ambiguity)throw new MeasureClarification(ambiguity);
}
export function measureClarificationText(options: string[], language: BrainLanguage) {
  const index=["en","fi","sv","ru"].indexOf(language);
  const question={en:"Which measure do you mean?",fi:"Mitä mittaria tarkoitat?",sv:"Vilket mått menar du?",ru:"Какой показатель вы имеете в виду?"}[language];
  return question+"\n\n"+options.flatMap(id=>{const c=capability(id);return c ? ["- "+c.labels[index]+" ("+c.unit+")"]:[];}).join("\n");
}

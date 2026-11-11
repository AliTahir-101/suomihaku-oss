import { createHash } from "node:crypto";
import { sourcePolicy } from "./web-policy";
import type { AnswerEvidence } from "./evidence-answer";
import type { WebEvidence } from "./web-search";
import type { PreparedPassageBindingDiagnostic } from "./prepared-passage-scope";

/** These are linkable identities of policy-approved SAVED PUBLIC content, not
 * anonymization. Never call the identity helper on user/model/answer text. */
export const evidenceDiagnosticLimits = Object.freeze({ events: 64, bytes: 32768, retrievalBytes: 8192, provenanceEvents: 54, provenanceBytes: 14848, criticalEvents: 9, criticalBytes: 16384, summaryBytes: 1536, sources: 12, passages: 6, passageBytes: 12000 });
export type EvidenceRecorder = (event: unknown) => void;
export type WriterDiagnosticPhase = "payload" | "generation" | "document" | "requirement" | "verification" | "final";
export type WriterDiagnosticOutcome = "failed" | "rejected" | "accepted" | "fallback" | "empty" | "thrown";
const writerCodes = ["ANSWER_CITATION", "ANSWER_COVERAGE_GAP", "ANSWER_CLAIM_SUPPORT", "ANSWER_GUIDANCE_COVERAGE", "ANSWER_HANDOFF_INVALID", "ANSWER_HEADER", "ANSWER_NUMBER", "ANSWER_REQUIREMENT_OMITTED", "ANSWER_REQUIREMENT_SUPPORT", "ANSWER_SHAPE", "ANSWER_TABLE_INCOMPLETE", "ANSWER_TABLE_REFERENCE", "ANSWER_TEXT", "ANSWER_EVIDENCE_LIMIT", "REQUESTED_EVIDENCE_OMITTED", "CONTEXT_LIMIT", "EVIDENCE_PACKING_INVALID", "OTHER"];
type Value = Record<string, unknown>;
type Identity = { sourceRef: string; passageRefs: string[] };
function object(raw: unknown, keys: readonly string[]): Value | undefined {
 try {
  if (!raw || typeof raw !== "object" || ![Object.prototype, null].includes(Object.getPrototypeOf(raw))) return;
  const ds = Object.getOwnPropertyDescriptors(raw), names = Reflect.ownKeys(raw);
  if (names.length !== keys.length || names.some(k => typeof k !== "string" || !keys.includes(k)) || keys.some(k => !Object.hasOwn(ds[k] ?? {}, "value"))) return;
  return Object.fromEntries(keys.map(k => [k, ds[k].value]));
 } catch { return; }
}
function array(raw: unknown, max: number): unknown[] | undefined {
 try {
  if (!Array.isArray(raw)) return;
  const ds = Object.getOwnPropertyDescriptors(raw) as unknown as Record<string,PropertyDescriptor>, keys = Reflect.ownKeys(raw);
  const length=ds.length?.value;
  if(!integer(length,0,max)||keys.length!==length+1)return;
  const out: unknown[] = [];
  for (let i = 0; i < length; i++) { const d = ds[String(i)]; if (!d || !Object.hasOwn(d, "value")) return; out.push(d.value); }
  return out;
 } catch { return; }
}
const hex = (v: unknown): v is string => typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
const integer = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const choice = (v: unknown, values: readonly string[]): v is string => typeof v === "string" && values.includes(v);
const actorAudiences = ["individual", "employer", "professional", "organisation", "authority", "general", "unknown"];
const rejectionReasons = ["actor-unbound", "actor-unknown", "audience-incompatible", "non-substantive", "scope-mismatch", "conflict", "applicability-not-established", "conditional-not-requested"];
function bindingDiagnostic(raw: unknown): Value | undefined {
 const hasSupport=!!raw&&typeof raw==="object"&&Object.hasOwn(raw,"support"),v=object(raw,["disposition","reasons","actorOrdinal","bound","actorAudience","requestedTask",...(hasSupport?["support"]:[])]),reasons=v&&array(v.reasons,8);
 if(!v||!choice(v.disposition,["accepted","rejected"])||!reasons||reasons.some(r=>!choice(r,rejectionReasons))||new Set(reasons).size!==reasons.length||!integer(v.actorOrdinal,-1,1)||typeof v.bound!=="boolean"||!(v.actorAudience===null||choice(v.actorAudience,actorAudiences))||!choice(v.requestedTask,["procedure","conditions","fact"]))return;
 if(v.bound?(v.actorOrdinal<0||v.actorAudience===null):(v.actorOrdinal!==-1||v.actorAudience!==null||!reasons.includes("actor-unbound")))return;
 if(v.bound&&reasons.includes("actor-unbound"))return;
 if(v.actorAudience==="unknown"?!reasons.includes("actor-unknown"):reasons.includes("actor-unknown"))return;
 if(v.disposition==="accepted"?reasons.length!==0||!v.bound||v.actorAudience==="unknown":reasons.length===0)return;
 const support=hasSupport?object(v.support,["mode","recipientOrdinal","facets"]):undefined;
 if(hasSupport&&(!support||!choice(support.mode,["case","public"])||!integer(support.recipientOrdinal,-1,1)||!integer(support.facets,0,63)||v.disposition==="accepted"&&support.facets===0))return;
 return{...v,reasons,...(support?{support}:{})};
}
function refs(raw: unknown) { const values = array(raw, 6); return values?.every(hex) ? values as string[] : undefined; }
function identity(raw: unknown): Identity | undefined { const v = object(raw, ["sourceRef", "passageRefs"]), p = v && refs(v.passageRefs); return v && hex(v.sourceRef) && p ? { sourceRef: v.sourceRef, passageRefs: p } : undefined; }
/** Strict closed metadata projection. Getters, extra/private fields and unknown
 * stages are dropped; no raw JSON/stringification occurs before projection. */
export function checkedEvidenceDiagnostic(raw: unknown): Value | undefined {
 try {
  const stage = raw && typeof raw === "object" ? Object.getOwnPropertyDescriptor(raw, "stage") : undefined;
  const name = stage && Object.hasOwn(stage, "value") ? stage.value : undefined;
  if (name === "start") {
   const v = object(raw,["stage","generation","preparation"]);
   if(!v||typeof v.generation!=="string"||!/^qwen-[a-f0-9]{24}$/.test(v.generation)||typeof v.preparation!=="string"||! /^[a-f0-9]{24}$/.test(v.preparation))return;
   return v;
  }
  if (name === "retrieval" || name === "fused" || name === "selected" || name === "accepted") {
   const v = object(raw, ["stage", "criterion", "sources", "omitted","incomplete",...(name==="retrieval"?["branch","queryOrdinal"]:[])]), sources = v && array(v.sources, name==="selected"?2:12);
   if (!v || !integer(v.criterion, 1, 4) || !(v.omitted===null||integer(v.omitted, 0, 72)) || typeof v.incomplete!=="boolean" || v.omitted===null&&!v.incomplete || !sources) return;
   const checked = sources.map(identity); if (checked.some(s => !s)) return;
   if(name==="retrieval"&&(!choice(v.branch,["webChunks","ptvChunks"])||!integer(v.queryOrdinal,1,3)))return;
   return { stage: name, criterion: v.criterion, sources: checked, omitted: v.omitted,incomplete:v.incomplete,...(name==="retrieval"?{branch:v.branch,queryOrdinal:v.queryOrdinal}:{}) };
  }
  if (name === "scope") {
   const v = object(raw, ["stage", "criterion", "sourceRef", "judgements"]), rows = v && array(v.judgements, 6);
   if (!v || !integer(v.criterion, 1, 4) || !hex(v.sourceRef) || !rows) return;
   const judgements: Value[] = [];
   for (const rawRow of rows) {
    const hasBinding=!!rawRow&&typeof rawRow==="object"&&Object.hasOwn(rawRow,"binding");
    const r = object(rawRow, ["passageIndex", "passageRef", "evidenceKind", "applicability", "evidenceAudience", "conflict", "scopeMatches",...(hasBinding?["binding"]:[])]);
    if (!r || !integer(r.passageIndex, 0, 5) || !hex(r.passageRef) || !choice(r.evidenceKind, ["substantive", "navigation", "background", "unknown"]) || !choice(r.applicability, ["direct", "conditional-answer", "conditional-guidance", "unestablished", "conflicting", "unknown"]) || !choice(r.evidenceAudience, ["individual", "employer", "professional", "organisation", "authority", "general", "unknown"]) || !choice(r.conflict, ["none", "subject", "action", "audience", "place", "direction"]) || typeof r.scopeMatches !== "boolean") return;
    const binding=hasBinding&&r?bindingDiagnostic(r.binding):undefined;if(hasBinding&&!binding)return;
    if(r.applicability==="conditional-guidance"&&(!binding||!binding.support||(binding.support as Value).mode!=="public"))return;
    if(binding?.disposition==="accepted"&&(r.evidenceKind!=="substantive"||r.scopeMatches!==true||r.conflict!=="none"||!["direct","conditional-answer","conditional-guidance"].includes(r.applicability as string)||r.applicability==="conditional-answer"&&binding.requestedTask!=="conditions"||r.evidenceAudience!=="general"&&r.evidenceAudience!==binding.actorAudience))return;
    judgements.push({...r,...(binding?{binding}:{})});
   }
   if (new Set(judgements.map(r => r.passageIndex)).size !== judgements.length) return;
   return { stage: name, criterion: v.criterion, sourceRef: v.sourceRef, judgements };
  }
  if (name === "writer-evidence") {
   const v = object(raw, ["stage", "attempt", "packetFormat", "packets", "unmapped"]), rows = v && array(v.packets, 8);
   if (!v || !integer(v.attempt,1,2) || v.packetFormat !== "saved-public-join-v1" || !integer(v.unmapped, 0, 8) || !rows) return;
   const packets:Value[] = [];
   for (const item of rows) {
    const r = object(item, ["packetId", "kind", "sourceRef", "passageRefs", "packetTextRef", "packetBytes", "mapping", "truncated"]), p = r && refs(r.passageRefs);
    if (!r || !integer(r.packetId, 1, 8) || !choice(r.kind, ["database", "official", "context"]) || !(r.sourceRef === null || hex(r.sourceRef)) || !p || r.sourceRef === null && p.length || !choice(r.mapping, ["exact", "not-mapped", "database-count-only"])) return;
    if (r.mapping === "exact" ? r.kind === "database" || !hex(r.sourceRef) || !hex(r.packetTextRef) || !integer(r.packetBytes, 1, 12010) || r.truncated !== false : r.sourceRef !== null || r.packetTextRef !== null || r.packetBytes !== null || r.truncated !== null || p.length !== 0) return;
    packets.push({ ...r, passageRefs: p });
   }
   if (new Set(packets.map(r => r.packetId)).size !== packets.length) return;
   return { stage: name, attempt:v.attempt,packetFormat: v.packetFormat, packets, unmapped: v.unmapped };
  }
  if (name === "verification") {
   const hasConditions=!!raw&&typeof raw==="object"&&Object.hasOwn(raw,"conditionsPreserved"),flags = ["valid", "grounded", "relevant", "natural", "coverageAccurate", "rolesPreserved",...(hasConditions?["conditionsPreserved"]:[])];
   const v = object(raw, ["stage", "attempt", "accepted", "issueCount", ...flags]);
   if (!v || !integer(v.attempt, 1, 2) || typeof v.accepted !== "boolean" || !(v.issueCount === null || integer(v.issueCount, 0, 5)) || flags.some(k => v[k] !== null && typeof v[k] !== "boolean")) return;
   if (v.accepted && (v.issueCount !== 0 || flags.some(k => v[k] !== true))) return;
   return v;
  }
  if (name === "writer-outcome") {
   const v=object(raw,["stage","phase","attempt","outcome","code"]);
   if(!v||!choice(v.phase,["payload","generation","document","requirement","verification","final"])||!integer(v.attempt,0,2))return;
   if(v.phase==="final"){
    if(!choice(v.outcome,["accepted","fallback","empty","thrown"])||v.code!=="NONE"||v.outcome==="accepted"&&v.attempt===0||v.outcome==="empty"&&v.attempt!==0)return;
   }else{
    if(v.phase==="payload"?v.attempt!==0:v.attempt===0)return;
    if(v.outcome==="rejected"?v.phase!=="verification"||v.code!=="VERDICT_REJECTED":v.outcome!=="failed"||!choice(v.code,writerCodes))return;
   }
   return v;
  }
  return;
 } catch { return; }
}
/** Low-priority provenance can never spend the reserved writer/verifier/outcome
 * bytes or event slots. Counts describe emitted events, never proof of execution. */
export function createEvidenceDiagnosticRecorder(requestId: string, emit: (line: string) => void) {
 const validId = typeof requestId==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(requestId);
 let events = 0, bytes = 0, retrievalBytes = 0, provenanceBytes = 0, provenanceEvents = 0, criticalBytes = 0, retrievalClosed = false, provenanceClosed = false, closed = false, finished = false, dropped = 0, sinkFailures = 0, started = false, identityIncomplete = false;
 const criticalKeys = new Set<string>();
 const counts = {retrieval:0,fused:0,selected:0,scope:0,accepted:0,writerEvidence:0,verification:0,writerOutcome:0};
 const send = (record: Value) => { const line = JSON.stringify(record); bytes += Buffer.byteLength(line); try { emit(line); } catch { sinkFailures=Math.min(65535,sinkFailures+1); } };
 const overflow = (partition: "retrieval" | "provenance" | "all") => { send({ event: "brain-answer-evidence", schema: 1, requestId, stage: "overflow", partition, incomplete: true }); };
 const record = (raw: unknown) => {
  try {
   if (!validId || finished || closed) return;
   const checked = checkedEvidenceDiagnostic(raw); if (!checked) {dropped=Math.min(65535,dropped+1);return;}
   if(checked.stage==="start"&&started){dropped=Math.min(65535,dropped+1);return;}
   const critical=checked.stage==="start"||checked.stage==="writer-evidence"||checked.stage==="verification"||checked.stage==="writer-outcome";
   const key=critical?(checked.stage==="writer-outcome"?`outcome:${checked.phase==="final"?"final":checked.attempt}`:`${checked.stage}:${checked.attempt??0}`):undefined;
   if(key&&criticalKeys.has(key)){dropped=Math.min(65535,dropped+1);return;}
   if(!critical&&(provenanceClosed||checked.stage === "retrieval" && retrievalClosed))return;
   const output = { event: "brain-answer-evidence", schema: 1, requestId, sequence: events + 1, ...checked }, lineBytes = Buffer.byteLength(JSON.stringify(output));
   if(critical){
    if(criticalKeys.size>=evidenceDiagnosticLimits.criticalEvents||criticalBytes+lineBytes>evidenceDiagnosticLimits.criticalBytes){closed=true;overflow("all");return;}
   }else{
    if(provenanceEvents>=evidenceDiagnosticLimits.provenanceEvents||provenanceBytes+lineBytes>evidenceDiagnosticLimits.provenanceBytes){provenanceClosed=true;overflow("provenance");return;}
    if(checked.stage==="retrieval"&&retrievalBytes+lineBytes>evidenceDiagnosticLimits.retrievalBytes){retrievalClosed=true;overflow("retrieval");return;}
   }
   // Includes every serialized ordinary event; summaryBytes reserves all three
   // possible overflow markers and the terminal summary, even at worst counts.
   if(events>=evidenceDiagnosticLimits.events||bytes+lineBytes>evidenceDiagnosticLimits.bytes){closed=true;overflow("all");return;}
   events++;if(critical){criticalBytes+=lineBytes;criticalKeys.add(key!);}else{provenanceBytes+=lineBytes;provenanceEvents++;if(checked.stage==="retrieval")retrievalBytes+=lineBytes;}
   if(checked.incomplete===true||typeof checked.omitted==="number"&&checked.omitted>0||typeof checked.unmapped==="number"&&checked.unmapped>0)identityIncomplete=true;
   if(checked.stage==="start")started=true;
   const countKey=checked.stage==="writer-evidence"?"writerEvidence":checked.stage==="writer-outcome"?"writerOutcome":checked.stage;
   if(typeof countKey==="string"&&Object.hasOwn(counts,countKey))counts[countKey as keyof typeof counts]++;
   send(output);
  } catch { /* No getters, serializers or sinks may alter answers/errors. */ }
 };
 return Object.assign(record,{finish(outcome:"completed"|"failed"|"cancelled"){
  try{if(!validId||finished)return;finished=true;
   const captureComplete=started&&outcome==="completed"&&counts.writerEvidence>0&&counts.verification>0&&criticalKeys.has("outcome:final")&&!retrievalClosed&&!provenanceClosed&&!closed&&!identityIncomplete&&dropped===0&&sinkFailures===0;
   send({event:"brain-answer-evidence",schema:1,requestId,stage:"end",outcome,captureComplete,events,dropped,sinkFailures,retrievalTruncated:retrievalClosed,provenanceTruncated:provenanceClosed,globalTruncated:closed,identityIncomplete,counts:{...counts}});
  }catch{/* Terminal diagnostics never replace release/original errors. */}
 }});
}
export function recordEvidence(recorder: EvidenceRecorder | undefined, raw: unknown) { try { const checked = checkedEvidenceDiagnostic(raw); if (recorder) recorder(checked ?? Object.freeze({stage:"invalid"})); } catch { /* Never an answer dependency. */ } }

/** Phase is supplied at the actual code boundary, never inferred from prose. */
export function recordWriterOutcome(recorder:EvidenceRecorder|undefined,attempt:number,phase:WriterDiagnosticPhase,outcome:WriterDiagnosticOutcome,error?:unknown){
 if(!recorder)return;
 try{
  let code=outcome==="rejected"?"VERDICT_REJECTED":phase==="final"?"NONE":"OTHER";
  if(phase!=="final"&&outcome==="failed"&&error instanceof Error){
   const d=Object.getOwnPropertyDescriptor(error,"message");
   if(d&&Object.hasOwn(d,"value")&&typeof d.value==="string"&&writerCodes.includes(d.value))code=d.value;
  }
  recordEvidence(recorder,{stage:"writer-outcome",attempt,phase,outcome,code});
 }catch{/* Original exceptions and answers are independent of diagnostics. */}
}

export function savedPublicIdentity(raw: { url: string; retrievedAt: string; passages: string[] }): Identity | undefined {
 try {
  const url = Object.getOwnPropertyDescriptor(raw, "url"), date = Object.getOwnPropertyDescriptor(raw, "retrievedAt"), passages = Object.getOwnPropertyDescriptor(raw, "passages");
  if (!url || !date || !passages || ![url, date, passages].every(d => Object.hasOwn(d, "value")) || typeof url.value !== "string" || Buffer.byteLength(url.value) > 2048 || sourcePolicy(url.value).mode !== "adapt" || typeof date.value !== "string" || date.value.length > 40 || !Number.isFinite(Date.parse(date.value))) return;
  const values = array(passages.value, 6); if (!values || values.some(p => typeof p !== "string" || p.length > 12000) || values.reduce((n: number, p) => n + Buffer.byteLength(p as string), 0) > 12000) return;
  const hash = (v: string) => createHash("sha256").update(v).digest("hex");
  return { sourceRef: hash(JSON.stringify([url.value, date.value])), passageRefs: values.map(p => hash(p as string)) };
 } catch { return; }
}
export function sourceManifest(candidates: readonly { url: string; retrievedAt: string; passages: string[] }[]) {
 const sources: Identity[] = []; let omitted = 0;
 try { const rows=array(candidates,12);if(!rows)return{sources,omitted:null,incomplete:true};for (const candidate of rows) { const value = savedPublicIdentity(candidate as Parameters<typeof savedPublicIdentity>[0]); if (value) sources.push(value); else omitted++; } } catch { return { sources: [], omitted: null,incomplete:true }; }
 return { sources, omitted,incomplete:omitted>0 };
}
export function recordScope(recorder: EvidenceRecorder | undefined, criterion: number, candidate: { url: string; retrievedAt: string; passages: string[] }, raw: unknown, diagnostics?: readonly PreparedPassageBindingDiagnostic[]) {
 try {
  if (!recorder) return;
  const saved = savedPublicIdentity(candidate), descriptor = raw && typeof raw === "object" ? Object.getOwnPropertyDescriptor(raw, "sources") : undefined, rows = descriptor && Object.hasOwn(descriptor, "value") ? array(descriptor.value, 6) : undefined;
  if (!saved || !rows) {recordEvidence(recorder,{stage:"invalid"});return;}
  const keys = ["id", "evidenceKind", "applicability", "evidenceAudience", "conflict", "scopeMatches"], judgements = [];
  const decisions=diagnostics===undefined?undefined:array(diagnostics,6),bindings=new Map<number,Value>();
  if(diagnostics!==undefined){if(!decisions||decisions.length!==rows.length){recordEvidence(recorder,{stage:"invalid"});return;}for(const rawDecision of decisions){const hasSupport=!!rawDecision&&typeof rawDecision==="object"&&Object.hasOwn(rawDecision,"support"),d=object(rawDecision,["id","kind","reasons","actorOrdinal","bound","actorAudience","requestedTask",...(hasSupport?["support"]:[])]);if(!d||!integer(d.id,0,saved.passageRefs.length-1)||bindings.has(d.id)){recordEvidence(recorder,{stage:"invalid"});return;}const binding=bindingDiagnostic({disposition:d.kind,reasons:d.reasons,actorOrdinal:d.actorOrdinal,bound:d.bound,actorAudience:d.actorAudience,requestedTask:d.requestedTask,...(hasSupport?{support:d.support}:{})});if(!binding){recordEvidence(recorder,{stage:"invalid"});return;}bindings.set(d.id,binding);}}
  for (const row of rows) {
   if (!row || typeof row !== "object") {recordEvidence(recorder,{stage:"invalid"});return;} const ds = Object.getOwnPropertyDescriptors(row);
   if (keys.some(k => !Object.hasOwn(ds[k] ?? {}, "value"))) {recordEvidence(recorder,{stage:"invalid"});return;}
   const id = ds.id.value; if (!integer(id, 0, saved.passageRefs.length - 1)) {recordEvidence(recorder,{stage:"invalid"});return;}
   if(decisions&&!bindings.has(id)){recordEvidence(recorder,{stage:"invalid"});return;}
   judgements.push({ passageIndex: id, passageRef: saved.passageRefs[id], ...Object.fromEntries(keys.slice(1).map(k => [k, ds[k].value])),...(decisions?{binding:bindings.get(id)}:{}) });
  }
  recordEvidence(recorder, { stage: "scope", criterion, sourceRef: saved.sourceRef, judgements });
 } catch { recordEvidence(recorder,{stage:"invalid"}); }
}
function ownSubset(raw:unknown,keys:readonly string[]){try{if(!raw||typeof raw!=="object")return;const ds=Object.getOwnPropertyDescriptors(raw);if(keys.some(k=>!Object.hasOwn(ds[k]??{},"value")))return;return Object.fromEntries(keys.map(k=>[k,ds[k].value]));}catch{return;}}
export function recordWriterEvidence(recorder: EvidenceRecorder | undefined, evidence: AnswerEvidence[], web: WebEvidence[], attempt=1) {
 try {
  if (!recorder)return;
  const evidenceRows=array(evidence,8),allWebRows=array(web,8),webRows=allWebRows?.slice(0,4);
  if(!evidenceRows||!webRows){recordEvidence(recorder,{stage:"invalid"});return;}
  const packets = []; let unmapped = 0;
  for (const rawPacket of evidenceRows) {
   const packet=ownSubset(rawPacket,["id","kind"]);
   if(!packet||!integer(packet.id,1,8)||!choice(packet.kind,["database","official","context"])){recordEvidence(recorder,{stage:"invalid"});return;}
   let saved: Identity | undefined;
   let packetText:string|undefined;
   if (packet.kind !== "database") {
    const payload=ownSubset(rawPacket,["text","sources"]),sourceRows=payload&&array(payload.sources,4);
    if(payload&&typeof payload.text==="string"&&payload.text.length<=12010&&sourceRows){packetText=payload.text;
     for(const rawRow of webRows){
      const row=ownSubset(rawRow,["url","retrievedAt","savedState","scopeVerified"]);if(!row||row.savedState!=="snapshot"||row.scopeVerified!==true||typeof row.url!=="string"||typeof row.retrievedAt!=="string")continue;
      const descriptors=Object.getOwnPropertyDescriptors(rawRow as object),passages=Object.hasOwn(descriptors.passages??{},"value")?array(descriptors.passages.value,6):Object.hasOwn(descriptors.quote??{},"value")?[descriptors.quote.value]:undefined;
      if(!passages||passages.some(p=>typeof p!=="string"||p.length>12000)||passages.reduce((n:number,p)=>n+Buffer.byteLength(p as string),0)>12000||!sourceRows.some(s=>{const v=ownSubset(s,["url","retrievedAt"]);return v!==undefined&&v.url===row.url&&v.retrievedAt===row.retrievedAt;}))continue;
      if(passages.filter(Boolean).join("\n\n")===packetText){saved=savedPublicIdentity({url:row.url,retrievedAt:row.retrievedAt,passages:passages as string[]});if(saved)break;}
     }
    }
   }
   if (packet.kind !== "database" && !saved) unmapped++;
   packets.push({ packetId: packet.id, kind: packet.kind, sourceRef: saved?.sourceRef ?? null, passageRefs: saved?.passageRefs ?? [], packetTextRef: saved&&packetText ? createHash("sha256").update(packetText).digest("hex") : null, packetBytes: saved&&packetText ? Buffer.byteLength(packetText) : null, mapping: saved ? "exact" : packet.kind === "database" ? "database-count-only" : "not-mapped", truncated: saved ? false : null });
  }
  recordEvidence(recorder, { stage: "writer-evidence", attempt,packetFormat: "saved-public-join-v1", packets, unmapped });
 } catch { recordEvidence(recorder,{stage:"invalid"}); }
}
export function recordVerification(recorder: EvidenceRecorder | undefined, attempt: number, raw: unknown, accepted: boolean) {
 try {
  if (!recorder || !raw || typeof raw !== "object") return; const ds = Object.getOwnPropertyDescriptors(raw), flags: Value = {};
  for (const key of ["valid", "grounded", "relevant", "natural", "coverageAccurate", "rolesPreserved"]) { const d = ds[key]; flags[key] = d && Object.hasOwn(d, "value") && typeof d.value === "boolean" ? d.value : null; }
  if(Object.hasOwn(ds,"conditionsPreserved")){const d=ds.conditionsPreserved;flags.conditionsPreserved=Object.hasOwn(d,"value")&&typeof d.value==="boolean"?d.value:null;}
  const issues = ds.issues, count = issues && Object.hasOwn(issues, "value") && Array.isArray(issues.value) && issues.value.length <= 5 ? issues.value.length : null;
  recordEvidence(recorder, { stage: "verification", attempt, accepted, issueCount: count, ...flags });
 } catch { /* Free reason/issues/draft fields are never read. */ }
}

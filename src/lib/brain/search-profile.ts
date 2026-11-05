import { checkedModelFailureDiagnostic, type ModelFailureDiagnostic } from "./model-diagnostics";
import { createEvidenceDiagnosticRecorder } from "./answer-evidence-diagnostics";
export const profileStages = ["admission", "security", "database-connect", "planning", "execution", "narration", "model", "model-reservation", "model-provider", "embedding", "hybrid-read", "catalogue", "statistics"] as const;
export type ProfileStage = typeof profileStages[number];
export type ProfileEvent = {event:"brain-search-timing"; requestId:string; stage:ProfileStage; elapsedMs:number; outcome:"ok"|"error"; sequence:number};
export function createSearchProfile(requestId:string, emit:(event:ProfileEvent)=>void = event=>console.info(JSON.stringify(event)), clock=()=>performance.now(), evidenceEmit:(line:string)=>void = line=>console.info(line)) {
  if (!/^[a-zA-Z0-9-]{1,64}$/.test(requestId)) throw Error("PROFILE_ID");
  let sequence=0;
  let failure: {error: Error; diagnostic: ModelFailureDiagnostic} | undefined;
  let evidenceRecorder: ReturnType<typeof createEvidenceDiagnosticRecorder> | undefined;
  return {
    // Only preparedChat's existing server-established private-admin gate calls
    // this. Ordinary profiles and every public path remain disabled by default.
    enableEvidenceDiagnostics(binding?:{generation:string;preparation:string}) { if(!evidenceRecorder){evidenceRecorder=createEvidenceDiagnosticRecorder(requestId,evidenceEmit);if(binding)evidenceRecorder({stage:"start",...binding});} },
    evidenceActive: () => !!evidenceRecorder,
    evidence: (event: unknown) => { try { evidenceRecorder?.(event); } catch { /* No answer dependency. */ } },
    finishEvidenceDiagnostics(outcome:"completed"|"failed"|"cancelled"){try{evidenceRecorder?.finish(outcome);}catch{/* Release is independent. */}},
    recordModelFailure(error:unknown, value:unknown) {
      // A later, unrelated terminal error must never inherit an earlier failure.
      // This state belongs to this profile/request, never a module/global cache.
      try {
        const diagnostic=checkedModelFailureDiagnostic(value);
        if (!(error instanceof Error) || !diagnostic) return;
        failure={error,diagnostic};
      } catch { /* Diagnostics cannot alter the original failure. */ }
    },
    modelFailure(error:unknown):ModelFailureDiagnostic|undefined {
      return failure && failure.error===error ? {...failure.diagnostic} : undefined;
    },
    async measure<T>(stage:ProfileStage, work:()=>Promise<T>):Promise<T> {
    if (!profileStages.includes(stage)) throw Error("PROFILE_STAGE");
    const start=clock(), index=++sequence;
    let outcome:ProfileEvent["outcome"]="error";
    try {const result=await work();outcome="ok";return result;}
    finally {try {emit({event:"brain-search-timing",requestId,stage,elapsedMs:Math.max(0,Math.round(clock()-start)),outcome,sequence:index});} catch { /* Logging cannot change an answer or bypass its checks. */ }}
  }};
}
export type SearchProfile = ReturnType<typeof createSearchProfile>;

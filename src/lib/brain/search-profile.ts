export const profileStages = ["admission", "security", "database-connect", "planning", "execution", "narration", "model", "model-reservation", "model-provider", "embedding", "hybrid-read", "catalogue", "statistics"] as const;
export type ProfileStage = typeof profileStages[number];
export type ProfileEvent = {event:"brain-search-timing"; requestId:string; stage:ProfileStage; elapsedMs:number; outcome:"ok"|"error"; sequence:number};
export function createSearchProfile(requestId:string, emit:(event:ProfileEvent)=>void = event=>console.info(JSON.stringify(event)), clock=()=>performance.now()) {
  if (!/^[a-zA-Z0-9-]{1,64}$/.test(requestId)) throw Error("PROFILE_ID");
  let sequence=0;
  return {async measure<T>(stage:ProfileStage, work:()=>Promise<T>):Promise<T> {
    if (!profileStages.includes(stage)) throw Error("PROFILE_STAGE");
    const start=clock(), index=++sequence;
    let outcome:ProfileEvent["outcome"]="error";
    try {const result=await work();outcome="ok";return result;}
    finally {try {emit({event:"brain-search-timing",requestId,stage,elapsedMs:Math.max(0,Math.round(clock()-start)),outcome,sequence:index});} catch { /* Logging cannot change an answer or bypass its checks. */ }}
  }};
}
export type SearchProfile = ReturnType<typeof createSearchProfile>;

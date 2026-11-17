/** Private prepared-reader topology: stages run in order and each call must
 * belong to the current stage. There are no per-stage or per-turn call caps;
 * the only production spend control is the monthly total-messages cap.
 */
export type PreparedTurnStage = "planning" | "execution" | "narration";
export function createPreparedTurnBudget(signal: AbortSignal) {
 const stages: readonly PreparedTurnStage[] = ["planning","execution","narration"];
 const used: Record<PreparedTurnStage,number> = {planning:0,execution:0,narration:0};
 let current=-1,total=0;
 return {
  enter(stage: PreparedTurnStage) {
   signal.throwIfAborted();
   if(stages[current+1]!==stage)throw Error("TURN_BUDGET_STAGE");
   current++;
  },
  consume(kind: "model" | "embedding", expectedStage: PreparedTurnStage, child: AbortSignal = signal) {
   signal.throwIfAborted();child.throwIfAborted();
   const stage=stages[current];
   if(!stage||stage!==expectedStage||!["model","embedding"].includes(kind)||kind==="embedding"&&stage!=="execution")throw Error("TURN_BUDGET_STAGE");
   // Counted for diagnostics only.
   used[stage]++;total++;
  },
  snapshot(){return Object.freeze({...used,total});},
  close(){current=stages.length;},
 };
}

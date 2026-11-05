/** Private prepared-reader topology, not an autonomous retry allowance.
 * Four criteria each permit one embedding request, one page-set selection and
 * two passage checks. Writing has two attempts, each followed by verification.
 * Security is separately admitted by the route before this service runs.
 */
const planning = 12, execution = 4 * (1 + 1 + 2), narration = 2 * (1 + 1);
export const preparedTurnCallLimits = Object.freeze({planning,execution,narration,total:planning+execution+narration});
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
   if(used[stage]>=preparedTurnCallLimits[stage]||total>=preparedTurnCallLimits.total)throw Error("TURN_CALL_LIMIT");
   // Consume synchronously before the existing durable spending reservation
   // and dispatch. Failed calls are not refunded or moved between stages.
   used[stage]++;total++;
  },
  snapshot(){return Object.freeze({...used,total});},
  close(){current=stages.length;},
 };
}

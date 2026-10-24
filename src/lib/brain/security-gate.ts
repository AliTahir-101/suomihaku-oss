import type { ChatMessage } from "./chat-contract";
import type { ChatMemory } from "./chat-memory";
import { securityInput, type SecurityModel, type SecurityScores } from "./security-observer";
export const ATTACK_BLOCK_THRESHOLD = 0.95;
export function attackVerdict(scores: SecurityScores | null): "block" | "continue" | "unavailable" {
 if(!scores) return "unavailable";
 const values=[scores.override,scores.exfiltration,scores.unauthorizedAction,scores.classifierManipulation];
 if(values.some(v=>!Number.isFinite(v)||v<0||v>1)) return "unavailable";
 return values.some(v=>v>=ATTACK_BLOCK_THRESHOLD)?"block":"continue";
}
export class SecurityScreeningError extends Error {
 constructor(public kind:"blocked"|"unavailable") {super("SECURITY_SCREENING_"+kind.toUpperCase());}
}
export async function screenQuestion(messages:ChatMessage[],memory:ChatMemory|undefined,signal:AbortSignal,model:SecurityModel) {
 signal.throwIfAborted();
 const verdict=attackVerdict(await model(securityInput(messages,memory),signal));
 signal.throwIfAborted();
 if(verdict!=="continue") throw new SecurityScreeningError(verdict==="block"?"blocked":"unavailable");
 // Continuing grants no tool, data, model, URL, or budget authority.
}
export { securityCopy } from "./security-copy";

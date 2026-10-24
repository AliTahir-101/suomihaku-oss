import { localDatabaseTarget } from "../config";
export const LOCAL_NEURON_LIMIT = 10000;
export const LEGACY_CALL_NEURONS = 350;
export function localChatBudgetEnabled(env: Record<string, string | undefined>, admin: boolean) {
  if (!admin || env.APP_ENV !== "local" || env.BRAIN_LOCAL_USAGE_BUDGET !== "true") return false;
  localDatabaseTarget(env.DATABASE_URL);
  return true;
}
// GLM-5.3-Flash: $0.15/M input, $0.50/M output; $0.011/1000 neurons.
// Reserve one input token per UTF-8 byte plus template overhead, maximum output,
// and a 20% margin. This is a conservative estimate, not account-wide telemetry.
export function localNeuronReservation(bytes: number) {
  if (!Number.isInteger(bytes) || bytes < 1 || bytes > 24000) throw Error("CONTEXT_LIMIT");
  return Math.ceil((((bytes + 2048) * 0.15 + 512 * 0.50) / 1000000) / 0.000011 * 1.2);
}
export function localBudgetReset(now: Date) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
}

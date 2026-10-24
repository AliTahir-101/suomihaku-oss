import test from "node:test";
import assert from "node:assert/strict";
import { localChatBudgetEnabled, localNeuronReservation, localBudgetReset } from "../../src/lib/brain/local-chat-budget";
void test("local budget is opt-in, admin-only and rejects remote databases", () => {
 const env = { APP_ENV: "local", BRAIN_LOCAL_USAGE_BUDGET: "true", DATABASE_URL: "postgresql://localhost:5433/suomihaku_local" };
 assert.equal(localChatBudgetEnabled(env, true), true);
 assert.equal(localChatBudgetEnabled(env, false), false);
 for (const APP_ENV of ["production", "preview", "development", ""]) assert.equal(localChatBudgetEnabled({ ...env, APP_ENV }, true), false);
 assert.equal(localChatBudgetEnabled({ ...env, BRAIN_LOCAL_USAGE_BUDGET: "false" }, true), false);
 assert.throws(() => localChatBudgetEnabled({ ...env, DATABASE_URL: "postgresql://example.com/suomihaku_local" }, true));
});
void test("reservations bound full input and output and reset at UTC midnight", () => {
 assert.equal(localNeuronReservation(24000), Math.ceil(((26048 * 0.15 + 512 * 0.50) / 1000000) / 0.000011 * 1.2));
 assert.ok(localNeuronReservation(24000) > localNeuronReservation(1000));
 for (const n of [0, -1, 24001, NaN]) assert.throws(() => localNeuronReservation(n));
 assert.equal(localBudgetReset(new Date("2026-10-16T23:59:59Z")).toISOString(), "2026-10-17T00:00:00.000Z");
});

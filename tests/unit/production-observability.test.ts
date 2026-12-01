import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";

void test("production error logging stays persisted and unsampled without exposing URL query strings", { skip: !existsSync("wrangler.production.jsonc") }, async()=>{
  const text=await readFile("wrangler.production.jsonc","utf8");
  const config=JSON.parse(text.replace(/,\s*([}\]])/g,"$1"));
  const observability=config.observability;
  assert.equal(observability.enabled,true);
  assert.equal(observability.head_sampling_rate,1);
  assert.equal(observability.logs.enabled,true);
  assert.equal(observability.logs.head_sampling_rate,1);
  assert.equal(observability.logs.persist,true);
  assert.equal(observability.logs.invocation_logs,true);
  assert.equal(observability.redact_query_string,true);
  assert.equal(observability.traces.enabled,false);
  assert.equal(config.vars.BRAIN_PUBLIC_CHAT_ENABLED,"false");
  assert.equal(config.vars.BRAIN_ADMIN_CHAT_ENABLED,"true");
  assert.equal(config.vars.BRAIN_PREPARATION_ID,"2d8c28fd3e4cdb5f5c34fff0");
});

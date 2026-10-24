import test from "node:test";
import assert from "node:assert/strict";
import { assertCollectionEnvironment } from "../../scripts/ingestion-collection-check";
const local = { APP_ENV: "local", BRAIN_CHAT_ENABLED: "false", BRAIN_CHAT_PROVIDER: "ollama", BRAIN_EMBEDDING_PROVIDER: "ollama", BRAIN_REMOTE_EMBEDDINGS_ENABLED: "false", BRAIN_SOURCE_PAGE_LIMIT: "5000" };
void test("collection requires disabled chat, local models and the approved checkpoint", () => {
  assert.doesNotThrow(() => assertCollectionEnvironment(local));
  assert.doesNotThrow(() => assertCollectionEnvironment({ ...local, BRAIN_SOURCE_PAGE_LIMIT: "unlimited" }));
  for (const changed of [{ APP_ENV: "production" }, { BRAIN_CHAT_ENABLED: "true" }, { BRAIN_CHAT_ENABLED: undefined }, { BRAIN_CHAT_PROVIDER: "openai" }, { BRAIN_EMBEDDING_PROVIDER: "cloudflare" }, { BRAIN_REMOTE_EMBEDDINGS_ENABLED: "true" }, { BRAIN_SOURCE_PAGE_LIMIT: "5001" }])
    assert.throws(() => assertCollectionEnvironment({ ...local, ...changed }));
});

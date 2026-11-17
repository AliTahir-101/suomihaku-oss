// Brain code has no default or fallback provider: missing configuration fails
// loudly. Unit tests therefore start from the same production profile that
// local development and production use, with offline placeholder credentials.
// Tests inject their own generators, so these values are never dispatched.
import { productionEmbeddingRevision } from "../../src/lib/brain/embedding-contract";
const defaults: Record<string, string> = {
  BRAIN_CHAT_PROVIDER: "openai",
  BRAIN_OPENAI_ENABLED: "true",
  OPENAI_API_KEY: "offline-placeholder-never-dispatched",
  BRAIN_EMBEDDING_PROVIDER: "cloudflare",
  BRAIN_REMOTE_EMBEDDINGS_ENABLED: "true",
  BRAIN_EMBEDDING_REVISION: productionEmbeddingRevision,
  CF_ACCOUNT_ID: "a".repeat(32),
  CF_AI_TOKEN: "offline-placeholder-never-dispatched",
};
for (const [key, value] of Object.entries(defaults)) process.env[key] ??= value;

import {
  assertBrainModelConfig,
  providerCredentials,
  type ModelEnv,
  type ModelProvider,
} from "./model-provider";
/** The only embedding model, local and production alike. */
export const embeddingModels = {
  cloudflare: { model: "@cf/qwen/qwen3-embedding-0.6b", dimensions: 1024 },
} as const;
/** Production vector-space revision (wrangler.production.jsonc). Query and
 * document vectors must share it; any other value fails loudly. */
export const productionEmbeddingRevision =
  "cf-cb254e3b-372b-4d4e-8526-ada79940427a-20261023";
export function assertEmbeddingConfig(env: ModelEnv) {
  if (env.BRAIN_EMBEDDING_PROVIDER !== "cloudflare")
    throw Error("PROVIDER_CONFIG");
  if (env.BRAIN_REMOTE_EMBEDDINGS_ENABLED !== "true")
    throw Error("REMOTE_EMBEDDINGS_DISABLED");
  if (env.BRAIN_EMBEDDING_REVISION !== productionEmbeddingRevision)
    throw Error("EMBEDDING_REVISION_REQUIRED");
  return "cloudflare" as const;
}
export function embeddingRequest(
  env: ModelEnv,
  texts: string[],
  kind: "query" | "document",
) {
  const p = assertEmbeddingConfig(env);
  if (
    !["query", "document"].includes(kind) ||
    !Array.isArray(texts) ||
    !texts.length ||
    texts.length > 4 ||
    texts.some(
      (t) =>
        typeof t !== "string" ||
        !t.trim() ||
        new TextEncoder().encode(t).length > 3000,
    )
  )
    throw Error("EMBEDDING_INPUT");
  const config = providerCredentials(p, env),
    model = embeddingModels[p],
    revision = productionEmbeddingRevision;
  const input = texts;
  const body =
    kind === "query"
      ? { queries: input, instruction: "Given a web search query, retrieve relevant passages that answer the query" }
      : { documents: input };
  return {
    provider: p,
    url: config.base + `/run/${model.model}`,
    headers: config.headers,
    body: JSON.stringify(body),
    dimensions: model.dimensions,
    space: `${p}/${model.model}/${revision}/${model.dimensions}/qwen-query-document-v1`,
    count: texts.length,
  };
}
export function embeddingVectors(
  provider: ModelProvider,
  raw: unknown,
  count: number,
  dimensions: number,
): number[][] {
  if (provider !== "cloudflare") throw Error("PROVIDER_CONFIG");
  const data = raw as { success?: boolean; result?: { data?: unknown } };
  if (data?.success !== true) throw Error("EMBEDDING_RESPONSE");
  const vectors = data?.result?.data;
  if (
    !Array.isArray(vectors) ||
    vectors.length !== count ||
    vectors.some(
      (v) =>
        !Array.isArray(v) ||
        v.length !== dimensions ||
        v.some((n) => typeof n !== "number" || !Number.isFinite(n)) ||
        !v.some((n) => n !== 0),
    )
  )
    throw Error("EMBEDDING_RESPONSE");
  return vectors as number[][];
}
export function requireEmbeddingSpace(
  querySpace: string,
  documentSpace: string,
) {
  if (querySpace !== documentSpace) throw Error("REINDEX_REQUIRED");
}

/** Startup/config validation for the whole brain model profile. Throws on any
 * missing or non-production setting; nothing falls back to another provider. */
export function assertBrainRuntimeConfig(env: ModelEnv) {
  const chat = assertBrainModelConfig(env);
  assertEmbeddingConfig(env);
  providerCredentials("cloudflare", env);
  return { ...chat, embedding: embeddingModels.cloudflare.model, revision: productionEmbeddingRevision };
}

import {
  providerCredentials,
  type ModelEnv,
  type ModelProvider,
} from "./model-provider";
export const embeddingModels = {
  ollama: { model: "embeddinggemma:300m", dimensions: 768 },
  cloudflare: { model: "@cf/qwen/qwen3-embedding-0.6b", dimensions: 1024 },
  openai: { model: "text-embedding-3-small", dimensions: 1536 },
} as const;
export function embeddingRequest(
  env: ModelEnv,
  texts: string[],
  kind: "query" | "document",
) {
  const provider = env.BRAIN_EMBEDDING_PROVIDER ?? "ollama";
  if (!["ollama", "cloudflare", "openai"].includes(provider))
    throw Error("PROVIDER_CONFIG");
  if (provider !== "ollama" && env.BRAIN_REMOTE_EMBEDDINGS_ENABLED !== "true")
    throw Error("REMOTE_EMBEDDINGS_DISABLED");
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
  const p = provider as ModelProvider,
    config = providerCredentials(p, env),
    model = embeddingModels[p];
  const revision = env.BRAIN_EMBEDDING_REVISION;
  if (!revision || !/^[a-zA-Z0-9:._-]{1,150}$/.test(revision))
    throw Error("EMBEDDING_REVISION_REQUIRED");
  const input =
    p === "ollama"
      ? texts.map((t) =>
          kind === "query"
            ? `task: search result | query: ${t}`
            : `title: none | text: ${t}`,
        )
      : texts;
  const body =
    p === "ollama"
      ? {
          model: model.model,
          input,
          truncate: false,
          keep_alive: "1m",
          options: { num_gpu: 0, num_thread: 4 },
        }
      : p === "openai"
        ? { model: model.model, input, encoding_format: "float" }
        : kind === "query"
          ? { queries: input, instruction: "Given a web search query, retrieve relevant passages that answer the query" }
          : { documents: input };
  return {
    provider: p,
    url:
      config.base +
      (p === "ollama"
        ? "/api/embed"
        : p === "openai"
          ? "/embeddings"
          : `/run/${model.model}`),
    headers: config.headers,
    body: JSON.stringify(body),
    dimensions: model.dimensions,
    space: `${p}/${model.model}/${revision}/${model.dimensions}/${p === "cloudflare" ? "qwen-query-document-v1" : "retrieval-v1"}`,
    count: texts.length,
  };
}
export function embeddingVectors(
  provider: ModelProvider,
  raw: unknown,
  count: number,
  dimensions: number,
): number[][] {
  const data = raw as {
    embeddings?: unknown;
    success?: boolean;
    result?: { data?: unknown };
    data?: { index: number; embedding: unknown }[];
  };
  if (provider === "cloudflare" && data?.success !== true)
    throw Error("EMBEDDING_RESPONSE");
  if (
    provider === "openai" &&
    (!Array.isArray(data?.data) ||
      data.data.length !== count ||
      new Set(data.data.map((d) => d.index)).size !== count ||
      data.data.some(
        (d) => !Number.isInteger(d.index) || d.index < 0 || d.index >= count,
      ))
  )
    throw Error("EMBEDDING_RESPONSE");
  const vectors =
    provider === "ollama"
      ? data?.embeddings
      : provider === "cloudflare"
        ? data?.result?.data
        : data?.data
            ?.slice()
            .sort((a, b) => a.index - b.index)
            .map((d) => d.embedding);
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

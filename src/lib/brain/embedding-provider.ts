import "server-only";
import { embeddingRequest, embeddingVectors } from "./embedding-contract";
import { ollamaBase, boundedModelJson } from "./model-provider";
import { reserveSearchSpend } from "./chat-settings";
import { SearchLimit } from "./chat-limits";
let running = false;
// Local admin development entry point; uploads and public retrieval are separate milestones.
export async function embedTexts(
  texts: string[],
  kind: "query" | "document",
  signal: AbortSignal,
  admin: boolean,
) {
  if (!admin || process.env.APP_ENV !== "local")
    throw Error("LOCAL_ADMIN_REQUIRED");
  const request = embeddingRequest(process.env, texts, kind);
  if (running) throw new SearchLimit("busy");
  signal.throwIfAborted();
  running = true;
  try {
    if (request.provider === "ollama") {
      const response = await fetch(ollamaBase(process.env) + "/api/tags", {
        redirect: "manual",
        signal: AbortSignal.any([signal, AbortSignal.timeout(3000)]),
      });
      const tags = (await boundedModelJson(response)) as {
        models?: { name: string; digest: string }[];
      };
      if (
        !Array.isArray(tags.models) ||
        !tags.models.some(
          (m) =>
            m.name === "embeddinggemma:300m" &&
            m.digest === process.env.BRAIN_EMBEDDING_REVISION,
        )
      )
        throw Error("REINDEX_REQUIRED");
    }
    // Remote embeddings use ordinary shared call caps, never the Gemma-specific neuron override.
    if (request.provider !== "ollama")
      await reserveSearchSpend(
        admin, "embedding",
        new TextEncoder().encode(request.body).length,
        request.provider,
      );
    const response = await fetch(request.url, {
      method: "POST",
      headers: request.headers,
      body: request.body,
      redirect: "manual",
      signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
    });
    if (request.provider === "ollama" && response.status === 400 && response.body) {
      // Decode only a small error body; it can never be returned as successful vectors.
      const failure = await boundedModelJson(new Response(response.body), 1024) as {error?: unknown};
      if (failure?.error === "the input length exceeds the context length") throw Error("EMBEDDING_CONTEXT_LIMIT");
      throw Error("PROVIDER");
    }
    const raw = await boundedModelJson(response, 262144);
    return {
      space: request.space,
      vectors: embeddingVectors(
        request.provider,
        raw,
        request.count,
        request.dimensions,
      ),
    };
  } finally {
    running = false;
  }
}

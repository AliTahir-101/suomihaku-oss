import "server-only";
import { embeddingRequest, embeddingVectors } from "./embedding-contract";
import { boundedModelJson } from "./model-provider";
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
    const response = await fetch(request.url, {
      method: "POST",
      headers: request.headers,
      body: request.body,
      redirect: "manual",
      signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
    });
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

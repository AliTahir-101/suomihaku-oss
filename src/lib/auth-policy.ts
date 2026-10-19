export function normalizeEmail(input: string): string {
  const email = input.normalize("NFKC").trim().toLowerCase();
  if (
    email.length > 254 ||
    !/^[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,63}$/.test(
      email,
    ) ||
    email.includes("..")
  )
    throw new Error("Invalid email");
  return email;
}
export function isAdminEmail(
  email: string,
  verified: Date | null,
  list = process.env.ADMIN_EMAILS ?? "",
) {
  return (
    verified !== null &&
    list
      .split(",")
      .map((v) => v.trim().toLowerCase())
      .filter(Boolean)
      .includes(email.toLowerCase())
  );
}
export function requestOrigin(request: Request): string {
  const url = new URL(request.url);
  if (process.env.APP_ENV === "local") {
    if (
      url.protocol !== "http:" ||
      !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    )
      throw new Error("Invalid local origin");
    const host = request.headers.get("host") ?? url.host;
    const browserUrl = new URL("http://" + host);
    if (
      browserUrl.host !== host ||
      !["localhost", "127.0.0.1", "[::1]"].includes(browserUrl.hostname) ||
      browserUrl.port !== url.port
    )
      throw new Error("Invalid local origin");
    return browserUrl.origin;
  }
  const configured = new URL(process.env.AUTH_URL ?? "");
  if (configured.protocol !== "https:" || configured.origin !== url.origin)
    throw new Error("Invalid origin");
  return configured.origin;
}
export function requireSameOrigin(request: Request) {
  const origin = requestOrigin(request);
  if (request.headers.get("origin") !== origin)
    throw new Error("Invalid origin");
}
export async function boundedBody(
  request: Pick<Request, "body">,
  limit = 4096,
  signal?: AbortSignal,
) {
  signal?.throwIfAborted();
  if (!request.body) return "";
  const reader = request.body.getReader();
  const abort = () => {
    void reader.cancel().catch(() => {});
  };
  signal?.addEventListener("abort", abort, { once: true });
  const decoder = new TextDecoder();
  let bytes = 0,
    text = "";
  try {
    while (true) {
      const part = await reader.read();
      signal?.throwIfAborted();
      if (part.done) break;
      bytes += part.value.byteLength;
      if (bytes > limit) {
        await reader.cancel();
        throw new Error("Body too large");
      }
      text += decoder.decode(part.value, { stream: true });
    }
    return text + decoder.decode();
  } finally {
    signal?.removeEventListener("abort", abort);
    reader.releaseLock();
  }
}

export function canRequestAdminSignIn(
  email: string,
  list = process.env.ADMIN_EMAILS ?? "",
) {
  try {
    return list
      .split(",")
      .map((v) => v.trim().toLowerCase())
      .filter(Boolean)
      .includes(normalizeEmail(email));
  } catch {
    return false;
  }
}

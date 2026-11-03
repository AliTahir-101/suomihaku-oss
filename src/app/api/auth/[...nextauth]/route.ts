import { preferredLocale } from "@/lib/translation-core";
import { NextRequest } from "next/server";
import { withDatabase } from "@/lib/db";
import { authFor } from "@/lib/auth";
import {
  boundedBody,
  canRequestAdminSignIn,
  normalizeEmail,
  requestOrigin,
  requireSameOrigin,
} from "@/lib/auth-policy";
import { reserveEmailSend } from "@/lib/auth-rate";

async function handle(request: NextRequest) {
  try {
    const origin = requestOrigin(request);
    const action = request.nextUrl.pathname.slice("/api/auth/".length);
    // Emailed links use an explicit confirmation POST, so scanners cannot consume them.
    if (action.startsWith("callback/"))
      return new Response(null, { status: 405 });
    if (request.method === "POST") requireSameOrigin(request);
    let body: string | undefined;
    if (request.method === "POST") body = await boundedBody(request);
    return await withDatabase(async (db) => {
      if (request.method === "POST" && action === "signin/email") {
        const email = normalizeEmail(
          new URLSearchParams(body).get("email") ?? "",
        );
        if (!canRequestAdminSignIn(email))
          return Response.json(
            {
              error: "Sign-in is unavailable for this account.",
              url: origin + "/api/auth/error?error=AccessDenied",
            },
            { status: 403, headers: { "Cache-Control": "no-store" } },
          );
        // Cloudflare supplies this header in deployed requests; never trust forwarded-for.
        const client =
          process.env.APP_ENV === "local"
            ? "local"
            : (request.headers.get("cf-connecting-ip") ?? "unknown");
        try {
          await reserveEmailSend(db, email, client);
        } catch {
          return Response.json(
            {
              error: "Please wait before trying again.",
              url: origin + "/api/auth/error?error=RateLimited",
            },
            { status: 429 },
          );
        }
      }
      const headers = new Headers(request.headers);
      headers.delete("x-forwarded-host");
      headers.delete("x-forwarded-proto");
      const clean = new NextRequest(
        origin + request.nextUrl.pathname + request.nextUrl.search,
        {
          method: request.method,
          headers,
          ...(body !== undefined ? { body } : {}),
        },
      );
      const auth = authFor(
        db,
        origin,
        preferredLocale(
          new URLSearchParams(body).get("locale") ?? undefined,
          request.headers.get("accept-language") ?? "",
        ),
      );
      const response = await (request.method === "POST"
        ? auth.handlers.POST(clean)
        : auth.handlers.GET(clean));
      response.headers.set("Cache-Control", "no-store");
      response.headers.set("Referrer-Policy", "no-referrer");
      return response;
    });
  } catch {
    return Response.json(
      { error: "Sign-in is temporarily unavailable." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }
}
export const GET = handle;
export const POST = handle;

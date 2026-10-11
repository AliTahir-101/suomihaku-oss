import { preferredLocale, translator } from "@/lib/translate";
import { NextRequest } from "next/server";
import { withDatabase } from "@/lib/db";
import { authFor } from "@/lib/auth";
import {
  boundedBody,
  normalizeEmail,
  requestOrigin,
  requireSameOrigin,
} from "@/lib/auth-policy";
export async function POST(request: Request) {
  let locale = preferredLocale(
    undefined,
    request.headers.get("accept-language") ?? "",
  );
  try {
    requireSameOrigin(request);
    const origin = requestOrigin(request);
    const data = new URLSearchParams(await boundedBody(request));
    locale = preferredLocale(
      data.get("locale") ?? undefined,
      request.headers.get("accept-language") ?? "",
    );
    const email = normalizeEmail(data.get("email") ?? "");
    const token = data.get("token") ?? "";
    if (!/^[a-f0-9]{64}$/.test(token)) throw new Error("Invalid token");
    return await withDatabase(async (db) => {
      const url =
        origin +
        "/api/auth/callback/email?" +
        new URLSearchParams({
          email,
          token,
          callbackUrl: origin + `/${locale}/dashboard`,
        });
      const headers = new Headers();
      headers.set("cookie", request.headers.get("cookie") ?? "");
      const response = await authFor(db, origin, locale).handlers.GET(
        new NextRequest(url, { headers }),
      );
      response.headers.set("Cache-Control", "no-store");
      response.headers.set("Referrer-Policy", "no-referrer");
      return response;
    });
  } catch {
    return Response.json(
      {
        error: translator(locale)(
          "This sign-in link could not be used. Request another link.",
        ),
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }
}

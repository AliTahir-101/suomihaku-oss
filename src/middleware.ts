import { NextResponse, type NextRequest } from "next/server";
import { isLocale } from "./lib/i18n";
import { contentSecurityPolicy } from "./lib/security-headers";
import { preferredLocale } from "./lib/translation-core";
export function middleware(request: NextRequest) {
  if (request.nextUrl.pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname =
      "/" +
      preferredLocale(
        request.cookies.get("suomihaku-language")?.value,
        request.headers.get("accept-language") ?? "",
      );
    const response = NextResponse.redirect(url);
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Vary", "Cookie, Accept-Language");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  }
  const locale = request.nextUrl.pathname.split("/")[1];
  const headers = new Headers(request.headers);
  const nonce = btoa(crypto.randomUUID());
  const csp = contentSecurityPolicy(
    nonce,
    process.env.NODE_ENV === "development",
    request.nextUrl.protocol === "https:",
  );
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);
  headers.set("x-suomihaku-locale", isLocale(locale) ? locale : "en");
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("Cache-Control", "private, no-store");
  if (
    String(process.env.APP_ENV) === "production" &&
    /^\/(en|fi|sv|ru)(\/(statistics(\/(origins|compare))?|services|about))?\/?$/.test(
      request.nextUrl.pathname,
    )
  )
    response.headers.set("X-Robots-Tag", "index, follow");
  else response.headers.set("X-Robots-Tag", "noindex, nofollow");
  if (request.nextUrl.protocol === "https:")
    response.headers.set("Strict-Transport-Security", "max-age=31536000");
  return response;
}
export const config = {
  matcher: ["/", "/en/:path*", "/fi/:path*", "/sv/:path*", "/ru/:path*"],
};

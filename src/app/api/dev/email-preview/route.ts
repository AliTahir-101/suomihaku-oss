import { requestOrigin } from "@/lib/auth-policy";
import { magicLinkTemplate } from "@/lib/email-template";
export function GET(request: Request) {
  if (process.env.APP_ENV !== "local")
    return new Response(null, { status: 404 });
  try {
    const origin = requestOrigin(request);
    const template = magicLinkTemplate(
      origin + "/en/signin/confirm#preview-only",
    );
    return new Response(template.html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Security-Policy":
          "sandbox; default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}

import { withDatabase } from "@/lib/db";
import { requestOrigin } from "@/lib/auth-policy";
export async function GET(request: Request) {
  if (
    process.env.APP_ENV !== "local" ||
    (process.env.MAIL_MODE ?? "capture") !== "capture"
  )
    return new Response(null, { status: 404 });
  try {
    requestOrigin(request);
    const messages = await withDatabase((db) =>
      db.capturedEmail.findMany({
        where: { expires: { gt: new Date() } },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          recipient: true,
          subject: true,
          link: true,
          createdAt: true,
        },
      }),
    );
    return Response.json(
      { messages },
      {
        headers: {
          "Cache-Control": "no-store",
          "Referrer-Policy": "no-referrer",
        },
      },
    );
  } catch {
    return new Response(null, { status: 503 });
  }
}

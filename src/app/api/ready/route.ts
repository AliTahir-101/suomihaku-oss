import { withDatabase } from "@/lib/db";
// Local diagnostics only. Cloud monitoring authentication is a separate deployment gate.
export async function GET() {
  if (process.env.APP_ENV !== "local")
    return new Response(null, { status: 404 });
  try {
    const schema = await withDatabase((db) =>
      db.appMetadata.findUnique({ where: { key: "schema" } }),
    );
    if (schema?.value !== "m1") throw new Error("Schema unavailable");
    return Response.json(
      { status: "ready" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    console.error(JSON.stringify({ event: "local_readiness_failed" }));
    return Response.json(
      { status: "unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

import { withDatabase } from "@/lib/db";
import { readEnvironment } from "@/lib/config";
import { readLanguages } from "@/lib/statistics/read-languages";
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const code = query.get("language") ?? "";
  if (
    !/^[a-z]{2,3}$/.test(code) ||
    query.getAll("language").length !== 1 ||
    [...query.keys()].some((k) => k !== "language")
  )
    return Response.json(
      { error: "Invalid language" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  try {
    const data = await withDatabase((db) =>
      readLanguages(
        db,
        readEnvironment(process.env).sourceMode,
        undefined,
        code,
      ),
    );
    if (!data)
      return Response.json(
        { error: "Unavailable" },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    return Response.json(data, {
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return Response.json(
      { error: "Unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

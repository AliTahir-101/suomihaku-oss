import { withDatabase } from "@/lib/db";
import { readEnvironment } from "@/lib/config";
import { municipalityCodes } from "@/lib/statistics/catalogue";
import { readLanguages } from "@/lib/statistics/read-languages";
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const area = query.get("municipality") ?? "";
  if (
    !municipalityCodes.includes(area) ||
    [...query.keys()].some((k) => k !== "municipality")
  )
    return Response.json(
      { error: "Invalid municipality" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  try {
    const data = await withDatabase((db) =>
      readLanguages(db, readEnvironment(process.env).sourceMode, area),
    );
    if (!data)
      return Response.json(
        { error: "Unavailable" },
        { status: 503, headers: { "Cache-Control": "no-store" } },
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

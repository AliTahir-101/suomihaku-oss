import { weatherEnabled } from "@/lib/weather/enabled";
import { readWeatherHistory } from "@/lib/weather/history";
export async function GET(request: Request) {
  if (!weatherEnabled()) return new Response(null, { status: 404 });
  const query = new URL(request.url).searchParams,
    station = query.get("station"),
    year = query.get("year") ?? "2025";
  if (
    !["2025", "2026"].includes(year) ||
    (station !== null && !/^\d{5,8}$/.test(station)) ||
    [...query.keys()].some((k) => !["station", "year"].includes(k))
  )
    return new Response(null, { status: 400 });
  try {
    const data = await readWeatherHistory(station, year);
    return Response.json(data, {
      headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
    });
  } catch {
    return Response.json({ available: false }, { status: 503 });
  }
}

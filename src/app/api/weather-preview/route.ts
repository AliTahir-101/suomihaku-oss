import { weatherEnabled } from "@/lib/weather/enabled";
import { pilotPlaces, type Place } from "@/lib/weather/model";
import { readWeather } from "@/lib/weather/read";
export async function GET(request: Request) {
  if (!weatherEnabled()) return new Response(null, { status: 404 });
  const query = new URL(request.url).searchParams,
    place = query.get("place") ?? "helsinki";
  if (
    !Object.hasOwn(pilotPlaces, place) ||
    [...query.keys()].some((k) => k !== "place")
  )
    return Response.json({ error: "Invalid place" }, { status: 400 });
  return Response.json(await readWeather(place as Place), {
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}

import { weatherEnabled } from "@/lib/weather/enabled";
import { warningRegion } from "@/lib/weather/regions";
import { boundedBody, requireSameOrigin } from "@/lib/auth-policy";
import { coordinates } from "@/lib/weather/location";
import { readLocationForecast, readWarnings } from "@/lib/weather/read";
export async function POST(request: Request) {
  if (!weatherEnabled()) return new Response(null, { status: 404 });
  const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
  try {
    requireSameOrigin(request);
  } catch {
    return new Response(null, { status: 403 });
  }
  try {
    const body = JSON.parse(await boundedBody(request, 240)) as Record<
      string,
      unknown
    >;
    const point = coordinates(body);
    const accuracy = typeof body.accuracy === "number" ? body.accuracy : 0;
    const [forecast, warnings] = await Promise.all([
      readLocationForecast(point),
      readWarnings(),
    ]);
    return Response.json(
      { ...forecast, warnings, warningRegion: warningRegion(point, accuracy) },
      { headers },
    );
  } catch {
    return Response.json(
      { error: "Location forecast unavailable" },
      { status: 400, headers },
    );
  }
}

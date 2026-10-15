import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { refreshWeatherHistory } from "../../src/lib/weather/history-refresh";
import handler, { WeatherCache } from "./weather-cache";
export { WeatherCache };
type Env = WeatherEnv & {
  REFRESH_DB: Hyperdrive;
  TEST_TOKEN: string;
  TEST_DEADLINE: string;
  WEATHER_SERVICE: { snapshot(input: unknown): Promise<unknown> };
};
export default {
  async fetch(request: Request, env: Env) {
    if (
      !env.TEST_TOKEN ||
      Date.now() > Date.parse(env.TEST_DEADLINE) ||
      request.headers.get("Authorization") !== "Bearer " + env.TEST_TOKEN
    )
      return new Response(null, { status: 404 });
    if (new URL(request.url).pathname === "/history") {
      const db = new PrismaClient({
        adapter: new PrismaPg({
          connectionString: env.REFRESH_DB.connectionString,
          max: 2,
          statement_timeout: 60000,
        }),
      });
      try {
        const key = "weather-hosted-history-v1";
        const previous = await db.appMetadata.findUnique({ where: { key } });
        if (previous) return Response.json(JSON.parse(previous.value));
        await db.appMetadata.create({
          data: { key, value: JSON.stringify({ state: "started" }) },
        });
        const result = await refreshWeatherHistory(db);
        await db.appMetadata.update({
          where: { key },
          data: { value: JSON.stringify({ state: "passed", result }) },
        });
        return Response.json({ state: "passed", result });
      } catch (error) {
        console.error(
          error instanceof Error ? error.name : "WEATHER_HISTORY_FAILED",
        );
        return Response.json({ state: "failed" }, { status: 500 });
      } finally {
        await db.$disconnect();
      }
    }
    if (new URL(request.url).pathname === "/live")
      return Response.json(
        await env.WEATHER_SERVICE.snapshot({
          kind: "place",
          place: "jyvaskyla",
        }),
      );
    return handler.fetch(request, env);
  },
};

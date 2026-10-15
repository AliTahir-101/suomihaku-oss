import { DurableObject, WorkerEntrypoint } from "cloudflare:workers";
import { loadForecast, loadWarnings } from "../lib/weather/upstream";
import { coordinates, forecastArea } from "../lib/weather/location";
import {
  pilotPlaces,
  type Snapshot,
  type Forecast,
  type Warnings,
} from "../lib/weather/model";
type Entry = Snapshot<Forecast | Warnings> & { attempted: number };
export class WeatherCache extends DurableObject<WeatherEnv> {
  protected now() {
    return Date.now();
  }
  protected provider(
    kind: string,
    input: string | ReturnType<typeof coordinates>,
  ) {
    return kind === "warnings" ? loadWarnings() : loadForecast(input);
  }
  private pending = new Map<string, Promise<Entry>>();
  async snapshot(input: { kind: string; place?: string; point?: unknown }) {
    const location =
      input.kind === "location" ? forecastArea(input.point) : null;
    if (
      !["location", "place", "warnings"].includes(input.kind) ||
      (input.kind === "place" &&
        (!input.place || !Object.hasOwn(pilotPlaces, input.place)))
    )
      throw Error("INPUT");
    const key = location
      ? `area:v1:${location.latitude},${location.longitude}`
      : input.kind === "warnings"
        ? "warnings"
        : `place:${input.place}`;
    const pending = this.pending.get(key);
    if (pending) return pending;
    if (this.pending.size >= 64) throw Error("BUSY");
    const task = this.load(key, input, location);
    this.pending.set(key, task);
    try {
      return await task;
    } finally {
      this.pending.delete(key);
    }
  }
  private async load(
    key: string,
    input: { kind: string; place?: string },
    location: ReturnType<typeof coordinates> | null,
  ): Promise<Entry> {
    const now = this.now();
    const previous = await this.ctx.storage.get<Entry>(key);
    const ttl = previous?.failed
      ? 60000
      : input.kind === "warnings"
        ? 300000
        : 1800000;
    if (previous && now - previous.attempted < ttl) return previous;
    // Reserve BEFORE upstream work, persist across restarts; separate warning budget.
    const allowed = await this.ctx.storage.transaction(async (tx) => {
      const lane = input.kind === "warnings" ? "warnings" : "forecast";
      const id = `budget:${lane}`;
      const old = await tx.get<{
        day: number;
        count: number;
        minute: number;
        burst: number;
      }>(id);
      const day = Math.floor(now / 86400000),
        minute = Math.floor(now / 60000);
      const count = old?.day === day ? old.count : 0,
        burst = old?.minute === minute ? old.burst : 0;
      if (
        count >= (lane === "warnings" ? 300 : 1000) ||
        burst >= (lane === "warnings" ? 2 : 20)
      )
        return false;
      await tx.put(id, { day, count: count + 1, minute, burst: burst + 1 });
      return true;
    });
    let entry: Entry = {
      ...(previous ?? { data: null, checked: null }),
      attempted: now,
      failed: true,
    };
    if (allowed) {
      try {
        entry = {
          data: await this.provider(input.kind, location ?? input.place!),
          checked: this.now(),
          attempted: now,
          failed: false,
        };
      } catch (error) {
        if (this.env.LOCAL_PREVIEW === "true")
          console.warn(
            error instanceof Error
              ? /^FMI_[A-Z_]+$/.test(error.message)
                ? error.message
                : "FMI_PROVIDER_FAILURE"
              : "FMI_FAILURE",
          );
      }
    }
    if (location) {
      await this.ctx.storage.transaction(async (tx) => {
        const index =
          (await tx.get<Record<string, number>>("area-index:v1")) ?? {};
        for (const [oldKey, time] of Object.entries(index)) {
          if (now - time > 7200000) {
            await tx.delete(oldKey);
            delete index[oldKey];
          }
        }
        if (!Object.hasOwn(index, key) && Object.keys(index).length >= 128) {
          const oldest = Object.keys(index).sort(
            (a, b) => index[a] - index[b],
          )[0];
          await tx.delete(oldest);
          delete index[oldest];
        }
        index[key] = now;
        await tx.put(key, entry);
        await tx.put("area-index:v1", index);
      });
    } else await this.ctx.storage.put(key, entry);
    return entry;
  }
}
export default class WeatherService extends WorkerEntrypoint<WeatherEnv> {
  async snapshot(input: { kind: string; place?: string; point?: unknown }) {
    return this.env.WEATHER_CACHE.getByName("national-v1").snapshot(input);
  }
  async fetch(request: Request) {
    const env = this.env;
    // Production has no public HTTP endpoint. Only explicitly enabled loopback rehearsal.
    if (
      env.LOCAL_PREVIEW !== "true" ||
      new URL(request.url).pathname !== "/snapshot" ||
      request.method !== "POST"
    )
      return new Response(null, { status: 404 });
    const reader = request.body?.getReader();
    if (!reader) return new Response(null, { status: 400 });
    let body = "",
      size = 0;
    const decoder = new TextDecoder();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 240) {
          await reader.cancel();
          return new Response(null, { status: 413 });
        }
        body += decoder.decode(value, { stream: true });
      }
      body += decoder.decode();
    } finally {
      reader.releaseLock();
    }
    try {
      return Response.json(
        await env.WEATHER_CACHE.getByName("national-v1").snapshot(
          JSON.parse(body),
        ),
        { headers: { "Cache-Control": "no-store" } },
      );
    } catch {
      return new Response(null, { status: 400 });
    }
  }
}

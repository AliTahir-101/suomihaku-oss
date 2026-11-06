import { preparedGuidanceCodes as codes } from "../../src/lib/brain/prepared-guidance-scope";
/** Readable synthetic semantic fixtures -> the actual compact model contract.
 * This adapter is test-only and does not mint or restore server authority. */
export function guidanceWire(raw: unknown): unknown {
  if (!raw || typeof raw !== "object" || !Object.hasOwn(raw, "sources"))
    return raw;
  const descriptor = Object.getOwnPropertyDescriptor(raw, "sources");
  if (
    !descriptor ||
    !Object.hasOwn(descriptor, "value") ||
    !Array.isArray(descriptor.value)
  )
    return raw;
  const sources = descriptor.value,
    ds = Object.getOwnPropertyDescriptors(sources),
    length = sources.length;
  if (
    Reflect.ownKeys(sources).length !== length + 1 ||
    Array.from({ length }, (_, i) => ds[String(i)]).some(
      (d) => !d || !Object.hasOwn(d, "value"),
    )
  )
    return raw;
  return {
    ...raw,
    sources: sources.map((r) => {
      const keys = [
          "id",
          "actor",
          "recipient",
          "as",
          "kind",
          "applies",
          "audience",
          "conflict",
          "match",
          "mode",
          "facets",
        ],
        fields =
          r && typeof r === "object" ? Object.getOwnPropertyDescriptors(r) : {};
      if (
        !r ||
        Reflect.ownKeys(r).length !== keys.length ||
        keys.some((k) => !Object.hasOwn(fields[k] ?? {}, "value"))
      )
        return r;
      const ordinal = (id: unknown) =>
        typeof id === "string" &&
        id.startsWith(`${(raw as { taskId: string }).taskId}:a`)
          ? Number(id.split(":a")[1])
          : NaN;
      return {
        i: r.id,
        a: r.actor === "unbound" ? -1 : ordinal(r.actor),
        r: r.recipient === "none" ? -1 : ordinal(r.recipient),
        s: codes.role.indexOf(r.as),
        k: codes.kind.indexOf(r.kind),
        p: codes.applies.indexOf(r.applies),
        u: codes.audience.indexOf(r.audience),
        c: codes.conflict.indexOf(r.conflict),
        m: r.match === true ? 1 : r.match === false ? 0 : -1,
        t: codes.mode.indexOf(r.mode),
        f: r.facets,
      };
    }),
  };
}

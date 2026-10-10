import { area, measure } from "./catalogue";
import { measureCodes, type DemographicKind } from "./indicators";
export function validateDemographics(
  rows: Array<{ coordinate: string; period: string; value: string | null }>,
  kind: DemographicKind,
) {
  const groups = new Map<string, Map<string, string | null>>();
  for (const row of rows) {
    const coordinate = Object.fromEntries(JSON.parse(row.coordinate)) as Record<
      string,
      string
    >;
    const key = coordinate[area] + ":" + row.period;
    let group = groups.get(key);
    if (!group) {
      group = new Map();
      groups.set(key, group);
    }
    group.set(coordinate[measure], row.value);
  }
  for (const group of groups.values()) {
    const values = measureCodes(kind).map((code) => group.get(code));
    if (values.some((v) => v == null)) continue; // No residual inference from incomplete categories.
    if (kind === "age") {
      const tenths = values.map((v) => {
        const [whole, fraction = "0"] = v!.split(".");
        return Number(whole) * 10 + Number(fraction);
      });
      if (Math.abs(tenths.reduce((a, b) => a + b, 0) - 1000) > 1)
        throw Error("GROUP_TOTAL_INVALID");
    } else {
      const [total, ...counts] = values.map((v) => BigInt(v!));
      if (counts.reduce((a, b) => a + b, 0n) !== total)
        throw Error("GROUP_TOTAL_INVALID");
    }
  }
}

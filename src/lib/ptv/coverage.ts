import areas from "./area-labels.json";
export function coverageFor(
  municipality: string,
  region: string,
  county: string,
) {
  const r = municipality
    ? areas["region-codes"].find(
        (a) => a.isValid && a.municipalities.includes(municipality),
      )
    : areas["region-codes"].find((a) => a.isValid && a.code === region);
  const municipalities = municipality
    ? [municipality]
    : (r?.municipalities ?? []);
  const counties =
    county && !municipality
      ? [county]
      : areas["wellbeing-services-county-codes"]
          .filter(
            (a) =>
              a.isValid &&
              a.municipalities.some((m) => municipalities.includes(m)),
          )
          .map((a) => a.code);
  if (!municipality && !region && !county) return {};
  return {
    OR: [
      { areaType: "WholeCountry" },
      ...(r && r.code !== "21"
        ? [{ areaType: "WholeCountryExceptAland" }]
        : []),
      ...(municipalities.length
        ? [{ municipalities: { hasSome: municipalities } }]
        : []),
      ...(r ? [{ regions: { has: r.code } }] : []),
      ...(counties.length ? [{ counties: { hasSome: counties } }] : []),
    ],
  };
}

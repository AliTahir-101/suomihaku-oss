import { originMetadata, originYears, type OriginScope } from "./origins";
import arrivals2020 from "../../../tests/fixtures/statfin/origins/arrivals-2020.json";
import arrivals2021 from "../../../tests/fixtures/statfin/origins/arrivals-2021.json";
import arrivals2022 from "../../../tests/fixtures/statfin/origins/arrivals-2022.json";
import arrivals2023 from "../../../tests/fixtures/statfin/origins/arrivals-2023.json";
import arrivals2024 from "../../../tests/fixtures/statfin/origins/arrivals-2024.json";
import arrivals2025 from "../../../tests/fixtures/statfin/origins/arrivals-2025.json";
import birth_regions2020 from "../../../tests/fixtures/statfin/origins/birth-regions-2020.json";
import birth_regions2021 from "../../../tests/fixtures/statfin/origins/birth-regions-2021.json";
import birth_regions2022 from "../../../tests/fixtures/statfin/origins/birth-regions-2022.json";
import birth_regions2023 from "../../../tests/fixtures/statfin/origins/birth-regions-2023.json";
import birth_regions2024 from "../../../tests/fixtures/statfin/origins/birth-regions-2024.json";
import birth_regions2025 from "../../../tests/fixtures/statfin/origins/birth-regions-2025.json";
import birth_municipalities2020 from "../../../tests/fixtures/statfin/origins/birth-municipalities-2020.json";
import birth_municipalities2021 from "../../../tests/fixtures/statfin/origins/birth-municipalities-2021.json";
import birth_municipalities2022 from "../../../tests/fixtures/statfin/origins/birth-municipalities-2022.json";
import birth_municipalities2023 from "../../../tests/fixtures/statfin/origins/birth-municipalities-2023.json";
import birth_municipalities2024 from "../../../tests/fixtures/statfin/origins/birth-municipalities-2024.json";
import birth_municipalities2025 from "../../../tests/fixtures/statfin/origins/birth-municipalities-2025.json";
const fixtures: Record<OriginScope, Record<string, unknown>> = {
  arrivals: {
    "2020": arrivals2020,
    "2021": arrivals2021,
    "2022": arrivals2022,
    "2023": arrivals2023,
    "2024": arrivals2024,
    "2025": arrivals2025,
  },
  "birth-regions": {
    "2020": birth_regions2020,
    "2021": birth_regions2021,
    "2022": birth_regions2022,
    "2023": birth_regions2023,
    "2024": birth_regions2024,
    "2025": birth_regions2025,
  },
  "birth-municipalities": {
    "2020": birth_municipalities2020,
    "2021": birth_municipalities2021,
    "2022": birth_municipalities2022,
    "2023": birth_municipalities2023,
    "2024": birth_municipalities2024,
    "2025": birth_municipalities2025,
  },
};
export function originFixture(scope: OriginScope, year: string) {
  if (!originYears.includes(year)) throw Error("PERIOD_POLICY");
  return async (query?: unknown) =>
    query ? fixtures[scope][year] : originMetadata[scope];
}

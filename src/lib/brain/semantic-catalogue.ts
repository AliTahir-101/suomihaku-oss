// Reviewed capabilities, not answer templates. SQL remains owned by existing readers.
export const semanticCatalogueVersion = "prototype-2026-10-22-1";
export type Capability = {
  id: string;
  labels: [string, string, string, string];
  description: string;
  topic: string | null;
  metric?: string;
  scope: "named" | "nationwide" | "either" | "text" | "unavailable";
  grain: string;
  unit: string;
  caveat: string;
};
const weather = (
  id: string,
  labels: Capability["labels"],
  metric: string,
  description: string,
  unit: string,
): Capability => ({
  id,
  labels,
  metric,
  description,
  unit,
  topic: "weather-ranking",
  scope: "either",
  grain: "station; full calendar year",
  caveat:
    "One complete stable station per municipality, not residential conditions or a municipality-wide mean. Historical observations, not a forecast or climate normal. Incomplete coverage.",
});
export const semanticCatalogue: readonly Capability[] = [
  weather(
    "weather.frost",
    ["Frost days", "Pakkaspäivät", "Frostdagar", "Дни с заморозками"],
    "frost",
    "Count of days with minimum below zero; fewer means lower count.",
    "days",
  ),
  weather(
    "weather.mean",
    [
      "Mean temperature",
      "Keskilämpötila",
      "Medeltemperatur",
      "Средняя температура",
    ],
    "mean",
    "Annual mean temperature; warmer means higher.",
    "Celsius",
  ),
  weather(
    "weather.minimum",
    [
      "Lowest temperature",
      "Alin lämpötila",
      "Lägsta temperatur",
      "Минимальная температура",
    ],
    "low",
    "Annual lowest temperature, not winter average.",
    "Celsius",
  ),
  weather(
    "weather.maximum",
    [
      "Highest temperature",
      "Ylin lämpötila",
      "Högsta temperatur",
      "Максимальная температура",
    ],
    "high",
    "Annual highest temperature, not summer average.",
    "Celsius",
  ),
  weather(
    "weather.precipitation",
    ["Precipitation", "Sademäärä", "Nederbörd", "Осадки"],
    "rain",
    "Annual precipitation amount, not count of rainy days.",
    "mm",
  ),
  {
    id: "housing.rent",
    labels: [
      "Average rent per square metre",
      "Keskimääräinen neliövuokra",
      "Genomsnittlig kvadratmeterhyra",
      "Средняя арендная плата за квадратный метр",
    ],
    description:
      "Average monthly rent per square metre for one, two, or three-or-more rooms. Exact three-room figures are not available.",
    topic: "rents",
    scope: "named",
    grain: "municipality; quarter",
    unit: "EUR/m2/month",
    caveat:
      "Room category required: 1, 2, or 3+. Exact 3 is unavailable; never substitute the 3+ category. Not available listings or personal affordability. No nationwide ranking adapter yet.",
  },
  {
    id: "housing.distribution",
    labels: [
      "Median monthly rent and quartiles",
      "Kuukausivuokran mediaani ja kvartiilit",
      "Månadshyrans median och kvartiler",
      "Медианная месячная аренда и квартили",
    ],
    description:
      "Median and quartiles of monthly rents for one, two, or three-or-more rooms. Exact three-room figures are not available.",
    topic: "rent-distribution",
    scope: "named",
    grain: "municipality; quarter",
    unit: "EUR/month",
    caveat:
      "Room category required: 1, 2, or 3+. Exact 3 is unavailable; never substitute the 3+ category. Not interchangeable with rent per square metre.",
  },
  {
    id: "employment.rates",
    labels: [
      "Employment rates",
      "Työllisyysasteet",
      "Sysselsättningsgrader",
      "Показатели занятости",
    ],
    description: "Employment and unemployment rates.",
    topic: "employment",
    scope: "named",
    grain: "municipality; year",
    unit: "percent",
    caveat: "Not vacancies, eligibility or personal job prospects.",
  },
  {
    id: "population.total",
    labels: ["Population", "Väkiluku", "Folkmängd", "Население"],
    description: "Resident population in named municipalities.",
    topic: "population",
    scope: "named",
    grain: "municipality; year",
    unit: "residents",
    caveat: "Population stock, not migration flows.",
  },
  {
    id: "population.age",
    labels: ["Age groups", "Ikäryhmät", "Åldersgrupper", "Возрастные группы"],
    description: "Shares of residents in age groups.",
    topic: "age",
    scope: "named",
    grain: "municipality; year",
    unit: "percent",
    caveat: "Not service quality.",
  },
  {
    id: "migration.origins",
    labels: [
      "Immigration by country",
      "Maahanmuutto maittain",
      "Invandring per land",
      "Иммиграция по странам",
    ],
    description:
      "Nationwide immigration by country of departure with previous-year counts and numeric/percentage change.",
    topic: "migration-ranking",
    scope: "nationwide",
    grain: "country of departure; year",
    unit: "moves",
    caveat:
      "Moves, not population or unique people. Missing/zero prior values do not establish percentage growth.",
  },
  {
    id: "safety.crime",
    labels: [
      "Recorded offences",
      "Kirjatut rikokset",
      "Registrerade brott",
      "Зарегистрированные преступления",
    ],
    description: "Theft, robbery, assault and property damage counts.",
    topic: "crime",
    scope: "named",
    grain: "municipality; year",
    unit: "offences",
    caveat: "Raw counts, not per-capita risk or personal safety.",
  },
  {
    id: "transport.accidents",
    labels: [
      "Road accidents",
      "Liikenneonnettomuudet",
      "Trafikolyckor",
      "Дорожные аварии",
    ],
    description: "Road accidents, injuries and deaths.",
    topic: "road-accidents",
    scope: "named",
    grain: "municipality; year",
    unit: "events or people by measure",
    caveat: "Not exposure-adjusted risk.",
  },
  {
    id: "guidance.saved",
    labels: [
      "Saved guidance",
      "Tallennetut ohjeet",
      "Sparade anvisningar",
      "Сохранённые инструкции",
    ],
    description:
      "Public procedures, definitions and explanations in the saved source corpus; original and Finnish query retrieval.",
    topic: null,
    scope: "text",
    grain: "source passage",
    unit: "text",
    caveat:
      "Relevant saved passages with adaptation permission support narration; retain fetch dates. No live fetching.",
  },
  {
    id: "jobs.prospects",
    labels: [
      "Personal job prospects",
      "Omat työllistymismahdollisuudet",
      "Personliga jobbutsikter",
      "Личные перспективы работы",
    ],
    description:
      "Whether the user can find suitable work; municipal rates cannot determine this.",
    topic: null,
    scope: "unavailable",
    grain: "individual",
    unit: "",
    caveat: "No reviewed measure of personal job prospects.",
  },
  {
    id: "weather.sunshine",
    labels: [
      "Sunshine duration",
      "Auringonpaisteen kesto",
      "Solskenstid",
      "Продолжительность солнечного сияния",
    ],
    description: "Sunshine hours; temperature is not a substitute.",
    topic: null,
    scope: "unavailable",
    grain: "station",
    unit: "hours",
    caveat: "No reviewed sunshine binding in this saved-data prototype.",
  },
];
export const capability = (id: string) =>
  semanticCatalogue.find((c) => c.id === id);

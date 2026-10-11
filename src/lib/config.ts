export type AppEnvironment = "local" | "development" | "preview" | "production";
type Values = Record<string, string | undefined>;
export function readEnvironment(values: Values) {
  const environment = values.APP_ENV ?? "local";
  if (!["local", "development", "preview", "production"].includes(environment))
    throw new Error("APP_ENV is invalid");
  const sourceMode = values.SOURCE_MODE ?? "fixture";
  const aiMode = values.AI_MODE ?? "fake";
  if (sourceMode !== "fixture" && sourceMode !== "live")
    throw new Error("SOURCE_MODE is invalid");
  if (!["fake", "live", "disabled"].includes(aiMode))
    throw new Error("AI_MODE is invalid");
  if (
    environment === "production" &&
    (sourceMode != "live" || aiMode === "fake")
  )
    throw new Error("Production cannot use fixture providers");
  return {
    environment: environment as AppEnvironment,
    sourceMode: sourceMode as "fixture" | "live",
    aiMode,
  };
}
export function localDatabaseTarget(value: string | undefined) {
  if (!value)
    throw new Error(
      "A local database URL is required; run npm run local:setup",
    );
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Invalid database URL");
  }
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !["localhost", "127.0.0.1", "[::1]", "db"].includes(url.hostname) ||
    url.search !== "" ||
    url.hash !== ""
  )
    throw new Error(
      "Local database commands require a local host and no URL options",
    );
  const database = url.pathname.slice(1);
  if (
    database !== "suomihaku_local" &&
    !/^suomihaku_test_[a-f0-9]{32}$/.test(database)
  )
    throw new Error("Local database name is not allowed");
  return { url, database, host: url.hostname };
}

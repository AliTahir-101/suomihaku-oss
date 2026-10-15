export function weatherEnabled() {
  return (
    process.env.APP_ENV === "local" || process.env.WEATHER_ENABLED === "true"
  );
}

export function directoryHref(
  locale: string,
  input: Record<string, string | number | undefined>,
) {
  const query = new URLSearchParams();
  for (const key of [
    "q",
    "category",
    "serviceLanguage",
    "page",
    "municipality",
    "region",
    "county",
    "related",
    "service",
  ]) {
    const value = input[key];
    if (
      value === undefined ||
      value === "" ||
      (key === "page" && String(value) === "1")
    )
      continue;
    query.set(key, String(value));
  }
  return `/${locale}/services` + (query.size ? "?" + query.toString() : "");
}

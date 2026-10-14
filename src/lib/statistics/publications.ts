export type Publications = Record<string, string | null>;
export function hasNewPublication(
  displayed: Publications,
  current: unknown,
): boolean {
  if (!current || typeof current !== "object" || Array.isArray(current))
    return false;
  const latest = current as Record<string, unknown>;
  return Object.entries(displayed).some(
    ([key, version]) =>
      typeof latest[key] === "string" &&
      latest[key] !== "" &&
      latest[key] !== version,
  );
}

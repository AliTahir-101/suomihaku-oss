type Rule = { allow: boolean; path: string };
// Specific user-agent groups take precedence over wildcard groups. Longest rule wins.
export function robotsPolicy(
  text: string,
  path: string,
): { allowed: boolean; delayMs: number } {
  if (
    text.length > 64000 ||
    /content-signal\s*:.*(?:ai-input|search)\s*=\s*no/i.test(text)
  )
    return { allowed: false, delayMs: 0 };
  const groups: {
    agents: string[];
    rules: Rule[];
    delay: number;
    invalid: boolean;
  }[] = [];
  let group: (typeof groups)[number] | undefined;
  let directives = false;
  for (const line of text.split(/\r?\n/)) {
    const clean = line.split("#", 1)[0].trim();
    const i = clean.indexOf(":");
    if (i < 0) continue;
    const key = clean.slice(0, i).trim().toLowerCase(),
      value = clean.slice(i + 1).trim();
    if (key === "user-agent") {
      if (!group || directives) {
        group = { agents: [], rules: [], delay: 0, invalid: false };
        groups.push(group);
        directives = false;
      }
      group.agents.push(value.toLowerCase());
      continue;
    }
    if (!group) continue;
    if (["allow", "disallow", "crawl-delay"].includes(key)) directives = true;
    if (key === "crawl-delay") {
      if (!/^\d+(?:\.\d+)?$/.test(value)) group.invalid = true;
      else group.delay = Math.max(group.delay, Math.ceil(Number(value) * 1000));
    }
    if ((key === "allow" || key === "disallow") && value)
      group.rules.push({ allow: key === "allow", path: value });
  }
  const specific = groups.filter((g) => g.agents.includes("suomihakubot"));
  const selected = specific.length
    ? specific
    : groups.filter((g) => g.agents.includes("*"));
  const delayMs = Math.max(0, ...selected.map((g) => g.delay));
  if (selected.some((g) => g.invalid)) return { allowed: false, delayMs };
  let best = -1,
    allowed = true;
  for (const rule of selected.flatMap((g) => g.rules)) {
    const end = rule.path.endsWith("$");
    const raw = end ? rule.path.slice(0, -1) : rule.path;
    const pattern = raw
      .split("*")
      .map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join(".*");
    if (new RegExp("^" + pattern + (end ? "$" : "")).test(path)) {
      const length = raw.replace(/\*/g, "").length;
      if (length > best || (length === best && rule.allow)) {
        best = length;
        allowed = rule.allow;
      }
    }
  }
  return { allowed, delayMs };
}
export function robotsAllow(text: string, path: string) {
  return robotsPolicy(text, path).allowed;
}

type Dictionary = { tables: Record<string, { description: string; access: string; columns: Record<string, { type: string; description: string }> }> };
export function checkDictionary(schema: string, dictionary: Dictionary) {
  const models = [...schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)];
  if (!models.length) throw Error("EMPTY_SCHEMA");
  const seen = new Set<string>();
  for (const [, name, body] of models) {
    seen.add(name);
    const entry = dictionary.tables[name];
    if (!entry || !entry.description || !["public", "private", "operational"].includes(entry.access)) throw Error(`UNDOCUMENTED_TABLE:${name}`);
    const columns = new Set<string>();
    for (const line of body.split("\n")) {
      const match = line.match(/^\s*(\w+)\s+(\w+[?\[\]]*)/);
      if (!match) continue;
      const [, field, type] = match;
      columns.add(field);
      if (entry.columns[field]?.type !== type || !entry.columns[field]?.description.trim()) throw Error(`UNDOCUMENTED_COLUMN:${name}.${field}`);
    }
    if (Object.keys(entry.columns).some(key => !columns.has(key))) throw Error(`STALE_COLUMNS:${name}`);
  }
  if (Object.keys(dictionary.tables).some(name => !seen.has(name))) throw Error("STALE_TABLES");
  return { tables: seen.size, columns: Object.values(dictionary.tables).reduce((n, t) => n + Object.keys(t.columns).length, 0) };
}

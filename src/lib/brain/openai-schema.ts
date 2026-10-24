// Server-owned JSON Schema subset used by Brain. No eval, coercion or repair.
type Schema = Record<string, unknown>;
const keys = new Set(["type", "properties", "required", "additionalProperties", "items", "anyOf", "enum", "const", "uniqueItems", "minItems", "maxItems", "minLength", "maxLength", "minimum", "maximum", "pattern", "description", "title"]);
function canonical(value: unknown): string {
  return JSON.stringify(value && typeof value === "object"
    ? Array.isArray(value) ? value.map(v => JSON.parse(canonical(v)))
      : Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, JSON.parse(canonical(v))]))
    : value);
}
export function explicitSchemaTypes(schema: object): object {
  const visit = (input: object): Schema => {
    const node = { ...input } as Schema;
    if (Object.keys(node).some(k => !keys.has(k))) throw Error("OPENAI_SCHEMA_KEYWORD");
    if (node.properties) node.properties = Object.fromEntries(Object.entries(node.properties).map(([k, v]) => [k, visit(v)]));
    if (node.items) node.items = visit(node.items as object);
    if (Array.isArray(node.anyOf)) node.anyOf = node.anyOf.map(visit);
    if (!node.type) {
      const values = Object.hasOwn(node, "const") ? [node.const] : Array.isArray(node.enum) ? node.enum : [];
      const types = [...new Set(values.map(v => v === null ? "null" : typeof v === "number" ? Number.isInteger(v) ? "integer" : "number" : typeof v))];
      if (types.length === 1 && ["string", "integer", "number", "boolean", "null"].includes(types[0])) node.type = types[0];
    }
    if (node.type === "array" && !node.items) {
      if (node.maxItems !== 0) throw Error("OPENAI_SCHEMA_ITEMS");
      node.items = { type: "string" }; // Empty arrays have no item values to constrain.
    }
    delete node.uniqueItems; // Enforced against the ORIGINAL schema before returning JSON.
    return node;
  };
  return visit(schema);
}
export function openaiResponseSchema(schema: object): object {
  const converted = explicitSchemaTypes(schema);
  return Object.hasOwn(schema, "anyOf")
    ? { type: "object", additionalProperties: false, required: ["result"], properties: { result: converted } }
    : converted;
}
function matches(schema: Schema, value: unknown): boolean {
  if (Object.keys(schema).some(k => !keys.has(k))) return false;
  if (Array.isArray(schema.anyOf) && !schema.anyOf.some(branch => matches(branch, value))) return false;
  if (Object.hasOwn(schema, "const") && canonical(schema.const) !== canonical(value)) return false;
  if (Array.isArray(schema.enum) && !schema.enum.some(v => canonical(v) === canonical(value))) return false;
  const object = value !== null && typeof value === "object" && !Array.isArray(value);
  const typeMatches = (type: unknown) => type === "object" ? object : type === "array" ? Array.isArray(value)
    : type === "null" ? value === null : type === "integer" ? Number.isInteger(value)
    : type === "number" ? typeof value === "number" && Number.isFinite(value) : typeof value === type;
  if (schema.type && !(Array.isArray(schema.type) ? schema.type.some(typeMatches) : typeMatches(schema.type))) return false;
  if (typeof value === "string") {
    const length = [...value].length;
    if (typeof schema.minLength === "number" && length < schema.minLength || typeof schema.maxLength === "number" && length > schema.maxLength) return false;
    if (typeof schema.pattern === "string" && !new RegExp(schema.pattern, "u").test(value)) return false;
  }
  if (typeof value === "number" && (typeof schema.minimum === "number" && value < schema.minimum || typeof schema.maximum === "number" && value > schema.maximum)) return false;
  if (Array.isArray(value)) {
    if (typeof schema.minItems === "number" && value.length < schema.minItems || typeof schema.maxItems === "number" && value.length > schema.maxItems) return false;
    if (schema.uniqueItems === true && new Set(value.map(canonical)).size !== value.length) return false;
    if (schema.items && !value.every(v => matches(schema.items as Schema, v))) return false;
  }
  if (object) {
    const data = value as Record<string, unknown>, properties = (schema.properties ?? {}) as Record<string, Schema>;
    if (Array.isArray(schema.required) && schema.required.some(k => !Object.hasOwn(data, k))) return false;
    if (schema.additionalProperties === false && Object.keys(data).some(k => !Object.hasOwn(properties, k))) return false;
    for (const [k, child] of Object.entries(properties)) if (Object.hasOwn(data, k) && !matches(child, data[k])) return false;
  }
  return true;
}
export function checkedModelOutput(schema: object, value: unknown, provider = "openai"): unknown {
  if (provider !== "openai") return value;
  if (Object.hasOwn(schema, "anyOf")) {
    if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).join() !== "result") throw Error("MODEL_SCHEMA_INVALID");
    value = (value as { result: unknown }).result;
  }
  if (!matches(schema as Schema, value)) throw Error("MODEL_SCHEMA_INVALID");
  return value;
}

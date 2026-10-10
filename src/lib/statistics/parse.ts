// JSON.parse reviver source preserves decimal tokens before binary-number conversion.
// Fail closed on runtimes without this standard feature; never reconstruct exact decimals.
export function parseStatFin(text: string): unknown {
  const numbers = new WeakMap<object, Map<string, string>>();
  return JSON.parse(
    text,
    function (
      this: Record<string, unknown>,
      key: string,
      value: unknown,
      context?: { source?: string },
    ) {
      if (typeof value === "number") {
        if (!context?.source) throw new Error("EXACT_JSON_UNSUPPORTED");
        let tokens = numbers.get(this);
        if (!tokens) {
          tokens = new Map();
          numbers.set(this, tokens);
        }
        tokens.set(key, context.source);
      }
      if (
        key === "value" &&
        this.class === "dataset" &&
        value &&
        typeof value === "object"
      ) {
        const tokens = numbers.get(value);
        for (const [index, token] of tokens ?? [])
          (value as Record<string, unknown>)[index] = token;
      }
      return value;
    },
  );
}

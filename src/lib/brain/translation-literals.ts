// Keep actionable identifiers out of translation. Values remain server-owned.
const literals =
  /\b(?:P\.?O\.? Box|PL|PB)\s+\d+[, ]+\d{5}\s+[A-ZÅÄÖ][A-ZÅÄÖ -]*\b|\b[A-Z]{1,4}\s+\d{1,4}[a-z]?\b|https?:\/\/[^\s]+|[\w.+-]+@[\w.-]+\.[a-z]{2,}/gu;
export function protectTranslationLiterals(text: string, offset = 0) {
  const values: string[] = [];
  if (/__REF_\d+__/u.test(text)) throw Error("TRANSLATION_LITERAL");
  const masked = text.replace(literals, (value) => {
    values.push(value);
    return `__REF_${offset + values.length - 1}__`;
  });
  return {
    text: masked,
    restore(translated: string) {
      const refs = translated.match(/__REF_\d+__/gu) ?? [];
      if (
        refs.length !== values.length ||
        values.some(
          (_, i) =>
            refs.filter((r) => r === `__REF_${offset + i}__`).length !== 1,
        )
      )
        throw Error("TRANSLATION_LITERAL");
      return translated.replace(
        /__REF_(\d+)__/gu,
        (_, index) => values[Number(index) - offset],
      );
    },
  };
}

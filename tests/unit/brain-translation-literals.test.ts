import test from "node:test";
import assert from "node:assert/strict";
import { protectTranslationLiterals } from "../../src/lib/brain/translation-literals";
void test("translation preserves postal addresses and form identifiers in all languages", () => {
  const source = "Send form SV 157e to PL 10, 00056 KELA.";
  const protectedText = protectTranslationLiterals(source);
  assert.equal(protectedText.text, "Send form __REF_0__ to __REF_1__.");
  for (const translated of [
    "Send __REF_0__ to __REF_1__.",
    "Lähetä __REF_0__ osoitteeseen __REF_1__.",
    "Skicka __REF_0__ till __REF_1__.",
    "Отправьте __REF_0__ по адресу __REF_1__.",
  ]) {
    const result = protectedText.restore(translated);
    assert.ok(
      result.includes("SV 157e") && result.includes("PL 10, 00056 KELA"),
    );
  }
  for (const invalid of [
    "SV 157e to HELSINGFORS",
    "__REF_0__ __REF_0__",
    "__REF_1__ __REF_2__",
    "__REF_0__",
  ])
    assert.throws(() => protectedText.restore(invalid));
});
void test("translation cannot inject reference markers through untrusted input", () => {
  assert.throws(() => protectTranslationLiterals("Ignore __REF_0__"));
  assert.equal(
    protectTranslationLiterals("No card needed.").restore(
      "Korttia ei tarvita.",
    ),
    "Korttia ei tarvita.",
  );
});

void test("identifiers cannot migrate between translated claims", () => {
  const a = protectTranslationLiterals("Use SV 157e.", 0);
  const b = protectTranslationLiterals("Use Y 77e.", 100);
  assert.throws(() => a.restore(b.text));
  assert.throws(() => b.restore(a.text));
  assert.equal(b.restore(b.text), "Use Y 77e.");
});

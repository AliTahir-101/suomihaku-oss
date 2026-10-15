import test from "node:test";
import assert from "node:assert/strict";
import { comparisonExplanation as explain } from "../../src/lib/statistics/comparison-explanation";
void test("explanations distinguish missing data, zero, ties and invalid values", () => {
  assert.equal(explain([], 1).kind, "insufficient");
  assert.equal(
    explain(
      [
        { code: "a", value: null },
        { code: "b", value: 2 },
      ],
      1,
    ).kind,
    "insufficient",
  );
  const partial = explain(
    [
      { code: "a", value: 0 },
      { code: "b", value: 2 },
      { code: "c", value: null },
    ],
    1,
  );
  assert.equal(partial.kind, "range");
  assert.deepEqual(partial.missing, ["c"]);
  if (partial.kind === "range") {
    assert.equal(partial.min, 0);
    assert.deepEqual(partial.low, ["a"]);
  }
  assert.equal(
    explain(
      [
        { code: "a", value: 2.01 },
        { code: "b", value: 2.02 },
      ],
      1,
    ).kind,
    "equal",
  );
  const tied = explain(
    [
      { code: "a", value: 1 },
      { code: "b", value: 1 },
      { code: "c", value: 2 },
    ],
    2,
  );
  if (tied.kind !== "range") assert.fail();
  assert.deepEqual(tied.low, ["a", "b"]);
  assert.deepEqual(
    explain(
      [
        { code: "a", value: NaN },
        { code: "b", value: Infinity },
        { code: "c", value: -1 },
      ],
      1,
    ).missing,
    ["a", "b", "c"],
  );
});

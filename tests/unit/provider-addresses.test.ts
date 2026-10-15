import test from "node:test";
import assert from "node:assert/strict";
import {
  sourceAddresses,
  safeTarget,
  proposal,
} from "../../src/lib/provider-addresses";
await test("address policy pins exact origins, resource identity, and hides unsafe destinations", () => {
  const source = sourceAddresses[0],
    target = source.replace("/v1/", "/v2/");
  assert.equal(safeTarget(source, target), true);
  for (const bad of [
    target.replace("https:", "http:"),
    target.replace("stat.fi", "stat.fi.evil.test"),
    target.replace("stat.fi", "other.stat.fi"),
    target.replace("stat.fi", "stat.fi:444"),
    target + "?token=secret",
    target + "#secret",
    target.replace("https://", "https://user:secret@"),
    target.replace("11ra", "11rm"),
    target.replace("vaerak", "other"),
    "http://127.0.0.1/private",
  ])
    assert.equal(safeTarget(source, bad), false, bad);
  assert.equal(
    proposal(source, new URL(source), "https://evil.test/token-secret").target,
    null,
  );
  assert.equal(
    proposal(source, new URL(source), target + "?secret=value").target,
    null,
  );
  assert.equal(proposal(source, new URL(target), target).target, null);
  assert.equal(
    proposal(source, new URL(source), new URL(target).pathname).target,
    target,
  );
  assert.equal(sourceAddresses.length, 18);
});


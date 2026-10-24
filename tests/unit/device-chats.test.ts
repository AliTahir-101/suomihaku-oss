import test from "node:test";
import assert from "node:assert/strict";
import { readDeviceChats, chatExpiry } from "../../src/lib/brain/device-chats";
const now = 1800000000000;
const chat = { id: "one", updatedAt: now, turns: [{ question: "hi", result: { markdown: "hello", sources: [] } }] };
void test("device history prunes expiry without renewing it and only retains known fields", () => {
  const raw = JSON.stringify([{ ...chat, secret: "discard" }, { ...chat, id: "old", updatedAt: now - chatExpiry }]);
  assert.deepEqual(readDeviceChats(raw, now), [chat]);
  assert.deepEqual(readDeviceChats(JSON.stringify([{ ...chat, updatedAt: now - chatExpiry + 1 }]), now)[0].updatedAt, now - chatExpiry + 1);
});
void test("device history is bounded and rejects malformed or duplicate entries", () => {
  for (const value of [null, {}, [chat, chat], Array(6).fill(chat), [{ ...chat, updatedAt: now + 1 }], [{ ...chat, turns: Array(11).fill(chat.turns[0]) }], [{ ...chat, turns: [{ question: "hi", result: { markdown: "x".repeat(24001), sources: [] } }] }]])
    assert.throws(() => readDeviceChats(JSON.stringify(value), now));
});

void test("older spatial-pilot conversations retain their text without loading map payloads", () => {
  const legacy = [{ ...chat, turns: [{ question: "Libraries nearby?", result: {
    markdown: "Previously saved answer", sources: [],
    places: { municipality: "Espoo", matched: 1, items: [{ id: "node/1" }] },
    mappedCoverage: true,
  } }] }];
  const restored = readDeviceChats(JSON.stringify(legacy), now);
  assert.equal(restored[0].turns[0].result.markdown, "Previously saved answer");
  assert.equal("places" in restored[0].turns[0].result, false);
  assert.equal("mappedCoverage" in restored[0].turns[0].result, false);
});

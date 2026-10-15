import { test } from "node:test";
import assert from "node:assert/strict";
import { transport } from "../../src/lib/statistics/transport";
import { ptvTransport } from "../../src/lib/ptv/transport";
import { deliverEmail } from "../../src/lib/enginemailer";
await test("all external transports reject redirects without following or forwarding credentials", async () => {
  let calls = 0;
  const redirect: typeof fetch = async (_url, init) => {
    calls++;
    assert.equal(init?.redirect, "manual");
    return new Response(null, {
      status: 302,
      headers: { Location: "https://untrusted.example/" },
    });
  };
  await assert.rejects(
    transport(async () => {}, Date.now() + 10000, redirect)(),
    /SOURCE_HTTP/,
  );
  await assert.rejects(
    ptvTransport("test-key", async () => {}, Date.now() + 10000, redirect)(1),
    /PTV_HTTP/,
  );
  await assert.rejects(
    deliverEmail(
      {
        key: "test-key",
        sender: "noreply@suomihaku.fi",
        to: "test@example.test",
        subject: "test",
        html: "test",
      },
      redirect,
    ),
    /Email delivery failed/,
  );
  assert.equal(
    calls,
    3,
    "exactly one request per provider; no redirect follow or retry",
  );
});

import assert from "node:assert/strict";
import { test } from "node:test";
import robots from "../../src/app/robots";
await test("training directives preserve generic search access and private exclusions", () => {
  const previous = process.env.APP_ENV;
  try {
    process.env.APP_ENV = "production";
    const rules = robots().rules;
    assert.ok(Array.isArray(rules));
    const general = rules.find((rule) => rule.userAgent === "*");
    assert.equal(general?.allow, "/");
    assert.ok(Array.isArray(general?.disallow));
    assert.ok(general.disallow.includes("/*/admin"));
    const training = rules.find((rule) => Array.isArray(rule.userAgent));
    assert.deepEqual(training?.userAgent, ["GPTBot", "ClaudeBot"]);
    assert.equal(training?.disallow, "/");
    process.env.APP_ENV = "local";
    assert.deepEqual(robots().rules, { userAgent: "*", disallow: "/" });
  } finally {
    if (previous === undefined) Reflect.deleteProperty(process.env, "APP_ENV");
    else process.env.APP_ENV = previous;
  }
});

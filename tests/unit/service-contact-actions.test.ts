import { test } from "node:test";
import assert from "node:assert/strict";
import { channelView, phoneHref } from "../../src/lib/ptv/contacts";

void test("tap-to-call accepts plain numbers and rejects ambiguous or executable values", () => {
  assert.equal(phoneHref("+358 9 123-456"), "tel:+3589123456");
  assert.equal(phoneHref("09 123 456"), "tel:09123456");
  for (const value of [
    "+358 (0)9 123456",
    "123 ext 4",
    "javascript:alert(1)",
    "123;456",
    "*123#",
    "+",
    "12",
    "1234567890123456",
  ])
    assert.equal(phoneHref(value), null);
});
void test("a dial code without a number is not a contact and service-specific contacts win", () => {
  const raw = {
    languageVersions: {
      fi: {
        phoneNumbers: [{ dialCode: "+358" }],
        webAddress: { url: "https://example.org/general" },
      },
    },
  };
  assert.equal(channelView(raw, {}, "en").phones.length, 0);
  const specific = {
    languageVersions: {
      fi: {
        contactPhoneNumbers: [
          { number: "116117", chargeDescription: "Provider charge" },
        ],
        contactWebPages: [{ url: "https://example.org/specific" }],
      },
    },
  };
  const result = channelView(raw, specific, "en");
  assert.equal(result.phones[0].number, "116117");
  assert.equal(result.phones[0].charge, "Provider charge");
  assert.equal(result.links[0].url, "https://example.org/specific");
});

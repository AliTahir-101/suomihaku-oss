import test from "node:test";
import assert from "node:assert/strict";
import {
  checkedNarration,
  renderNarration,
  resolveEvidenceDraft,
  secondaryCopy,
} from "../../src/lib/brain/web-narration";
import { webAnswer } from "../../src/lib/brain/web-answer";
const rows = [
  {
    url: "https://www.kela.fi/kela-card",
    title: "Unused",
    quote: "This unrelated passage should never be cited.",
    retrievedAt: "2026-10-18",
    sourceUpdatedAt: null,
  },
  {
    url: "https://www.infofinland.fi/en/finnish-and-swedish",
    title: "Language learning",
    quote: "You can ask local adult education centres about language courses.",
    retrievedAt: "2026-10-18",
    sourceUpdatedAt: null,
  },
  {
    url: "https://en.wikipedia.org/wiki/Finland",
    title: "Background",
    quote:
      "Language learning can include conversation and cultural activities.",
    retrievedAt: "2026-10-18",
    sourceUpdatedAt: null,
  },
];
void test("mixed citations are compact, labelled and counted only when used in all languages", () => {
  for (const language of ["en", "fi", "sv", "ru"] as const) {
    const draft = checkedNarration(
      resolveEvidenceDraft(
        {
          coverage: "partial",
          claims: [
            {
              text: rows[1].quote,
              source: 2,
              passages: [1],
              purpose: "guidance",
            },
            {
              text: rows[2].quote,
              source: 3,
              passages: [1],
              purpose: "context",
            },
          ],
          followUp: {
            text: rows[2].quote,
            source: 3,
            passages: [1],
            purpose: "context",
          },
        },
        rows,
      ),
      rows,
    );
    const answer = renderNarration(
      draft,
      rows,
      language,
      webAnswer(rows, language),
    );
    assert.deepEqual(
      answer.sources.map((s) => s.url),
      rows.slice(1).map((s) => s.url),
    );
    assert.ok(answer.markdown.includes(secondaryCopy[language]));
    assert.ok(!answer.markdown.includes("source-3"));
    assert.ok(!answer.markdown.includes("Kela"));
    assert.ok(answer.markdown.includes("CC BY-SA"));
  }
});
void test("non-official instruction claims, quote-only sources and fabricated numbers fail closed", () => {
  for (const purpose of [undefined, "guidance"])
    assert.throws(() =>
      checkedNarration(
        {
          coverage: "complete",
          claims: [
            { text: rows[2].quote, source: 3, support: rows[2].quote, purpose },
          ],
        },
        rows,
      ),
    );
  assert.throws(() =>
    checkedNarration(
      {
        coverage: "complete",
        claims: [
          {
            text: "You must pay 99 euros.",
            source: 3,
            support: rows[2].quote,
            purpose: "context",
          },
        ],
      },
      rows,
    ),
  );
  assert.throws(() =>
    checkedNarration(
      {
        coverage: "complete",
        claims: [
          {
            text: rows[2].quote,
            source: 1,
            support: rows[2].quote,
            purpose: "context",
          },
        ],
      },
      [{ ...rows[2], url: "https://yle.fi/a/74-123" }],
    ),
  );
});

void test("source labels use reviewed exact hosts and distinguish non-official sources", async () => {
  const { sourceLabel, evidenceCopy } =
    await import("../../src/lib/brain/source-label");
  for (const language of ["en", "fi", "sv", "ru"] as const) {
    assert.equal(
      sourceLabel("https://www.kela.fi/kela-card", language),
      evidenceCopy[language].official,
    );
    assert.equal(
      sourceLabel("https://yle.fi/a/74-123", language),
      evidenceCopy[language].other,
    );
    assert.equal(
      sourceLabel("https://statfin.stat.fi/table", language),
      evidenceCopy[language].official,
    );
    assert.equal(
      sourceLabel("https://statfin.stat.fi.evil.example/table", language),
      evidenceCopy[language].unknown,
    );
  }
});

void test("retrieval combines permitted context and guidance within existing budgets", async () => {
  const { runWebSearch } = await import("../../src/lib/brain/web-search");
  let reads = 0,
    searches = 0;
  const result = await runWebSearch(
    {
      route: "web",
      query: "Finnish courses practice",
      terms: ["Finnish", "courses"],
      action: false,
      statisticsQuestion: "",
    },
    new AbortController().signal,
    {
      reserve: async () => {},
      search: async () => {
        searches++;
        return {
          web: {
            results: rows
              .slice(1)
              .map((r) => ({ url: r.url, title: "Finnish courses practice" })),
          },
        };
      },
      read: async (url) => {
        reads++;
        return {
          url,
          html: "<main><p>Finnish courses offer language practice through regular classes and conversation.</p></main>",
          retrievedAt: "2026-10-18",
        };
      },
    },
  );
  assert.equal(result.length, 2);
  assert.equal(reads, 2);
  assert.equal(searches, 1);
  assert.ok(result.some((r) => r.url.includes("wikipedia")));
  assert.ok(result.some((r) => r.url.includes("infofinland")));
});

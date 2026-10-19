import { citedAnswer } from "../../src/lib/brain/chat-result";
import test from "node:test";
import assert from "node:assert/strict";
import type { Client } from "pg";
import { executeBrainTool } from "../../src/lib/brain/tools";
import { planGuidedQuestion } from "../../src/lib/brain/question";
import {
  formatBrainAnswer,
  answerMarkdown,
  type BrainLanguage,
} from "../../src/lib/brain/answer";
const input = { areas: ["KU091", "KU837"], year: "2025" };
const languages: BrainLanguage[] = ["fi", "sv", "en", "ru"];
const client = (rows: unknown[]) =>
  ({ query: async () => ({ rows }) }) as unknown as Pick<Client, "query">;
void test("guided questions require explicit valid selections and never accept instructions or SQL", () => {
  for (const bad of [
    {},
    { topic: "weather", ...input },
    { topic: "weather", ...input, language: "de" },
    { topic: "arrivals", ...input, language: "en" },
    {
      topic: "population",
      ...input,
      language: "en",
      sql: "SELECT * FROM users",
    },
    { topic: "weather", areas: input.areas, language: "en" },
    { topic: "weather", ...input, areas: [], language: "en" },
  ])
    assert.throws(() => planGuidedQuestion(bad));
  for (const language of languages)
    assert.equal(
      planGuidedQuestion({ topic: "population", ...input, language }).name,
      "compare_population",
    );
});
void test("all four population answers carry year-end meaning, preliminary status and one source", async () => {
  const rows = ["KU091", "KU837"].flatMap((area_code) =>
    [2024, 2025].map((year) => ({
      area_code,
      period: String(year),
      value: year === 2024 ? "100" : "110",
      status: year === 2025 ? "preliminary" : "observed",
      version_id: "published-v1",
      classification: "alue_23_20260101",
      source_updated_at: "2026-01-01",
      retrieved_at: "2026-01-02",
    })),
  );
  const result = await executeBrainTool(
    client(rows),
    "compare_population",
    input,
  );
  for (const language of languages) {
    const answer = formatBrainAnswer(result, language);
    assert.equal(answer.language, language);
    assert.equal(answer.outcome, "limited");
    assert.equal(answer.sources.length, 1);
    assert.equal(answer.sources[0].period, "2025-12-31");
    assert.equal(answer.sources[0].version, "published-v1");
    assert.equal(answer.rows.length, 2);
    assert.match(answer.rows[0].paragraphs![0], /110/);
    assert.match(citedAnswer(answer).markdown, /\[1\]\(#source-1\)/);
    assert.ok(!citedAnswer(answer).markdown.includes("\n- "));
    assert.match(answer.rows[0].facts[0], /110/);
    assert.match(answer.rows[0].facts[1], /10/);
    assert.match(answer.rows[0].facts[2], /10/);
    assert.match(answer.notes[0], /31/);
  }
});
void test("withheld and absent population are unavailable rather than numeric zero", async () => {
  const result = await executeBrainTool(
    client([
      {
        area_code: "KU091",
        period: "2025",
        value: null,
        status: "suppressed",
        version_id: "v1",
        classification: "alue_23_20260101",
        source_updated_at: "2026-01-01",
        retrieved_at: "2026-01-02",
      },
    ]),
    "compare_population",
    input,
  );
  const answer = formatBrainAnswer(result, "en");
  assert.equal(answer.outcome, "unavailable");
  assert.equal(answer.rows[0].facts[0], "Withheld");
  assert.equal(answer.rows[1].facts[0], "Unavailable");
  assert.ok(
    answer.rows.every((r) => r.facts.every((f) => !f.includes("0 residents"))),
  );
});
void test("unavailable weather has no fabricated measurements or citations in any locale", async () => {
  const result = await executeBrainTool(client([]), "compare_weather", input);
  for (const language of languages) {
    const answer = formatBrainAnswer(result, language);
    assert.equal(answer.outcome, "unavailable");
    assert.deepEqual(answer.rows, []);
    assert.deepEqual(answer.sources, []);
  }
});
void test("weather answer retains station, incomplete-day notice and trace limitation", async () => {
  let n = 0;
  const db = {
    query: async () => ({
      rows:
        ++n === 1
          ? [
              {
                build_id: "b1",
                start_day: "2024-01-01",
                end_day: "2025-12-31",
                published_at: "2026-01-01",
              },
            ]
          : [
              {
                region: "Helsinki",
                stationId: "station",
                name: "<script>alert(1)</script>",
                period: "2025",
                temperatureDays: 300,
                minimumDays: 300,
                maximumDays: 300,
                rainDays: 300,
                traceDays: 2,
                mean: 4,
                minimum: -10,
                maximum: 20,
                rain: 100,
                frostDays: 5,
              },
            ],
    }),
  } as unknown as Pick<Client, "query">;
  const answer = formatBrainAnswer(
    await executeBrainTool(db, "compare_weather", input),
    "en",
  );
  assert.equal(answer.outcome, "limited");
  assert.match(answer.rows[0].facts[0], /300\/365/);
  assert.match(answer.rows[0].facts[0], /Incomplete coverage/);
  assert.match(answer.rows[0].facts[0], /previous year: Unavailable/);
  assert.ok(answer.notes.some((n) => n.includes("lower bound")));
  assert.equal(answer.sources[0].version, "b1");
  assert.ok(!answerMarkdown(answer).includes("<script>"));
});

void test("missing latest population has honest localized wording without a fabricated date", async () => {
  const result = await executeBrainTool(
    client([{ year: null }]),
    "compare_population",
    { ...input, year: "latest" },
  );
  for (const language of languages) {
    const answer = formatBrainAnswer(result, language);
    assert.equal(answer.outcome, "unavailable");
    assert.deepEqual(answer.sources, []);
    assert.doesNotMatch(answerMarkdown(answer), /latest|NaN|undefined|2026/);
  }
});
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Markdown from "react-markdown";
import { routingHistory } from "../../src/lib/brain/conversation-context";

void test("formatted answers render bold figures and data dates without changing four-language follow-up context", async () => {
  const result = await executeBrainTool(
    client(
      [2024, 2025].map((year) => ({
        area_code: "KU179",
        period: String(year),
        value: year === 2025 ? "149895" : "149194",
        status: "observed",
        version_id: "v1",
        classification: "alue_23_20260101",
        source_updated_at: "2026-01-01",
        retrieved_at: "2026-01-02",
      })),
    ),
    "compare_population",
    { areas: ["KU179"], year: "2025" },
  );
  for (const language of languages) {
    const answer = formatBrainAnswer(result, language);
    const { markdown, sources } = citedAnswer(answer);
    const figure = new Intl.NumberFormat(language).format(149895);
    assert.ok(markdown.includes(`**${figure} `));
    assert.ok(markdown.includes("**2025**"));
    const date = new Intl.DateTimeFormat(language, {
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    }).format(new Date("2025-12-31"));
    assert.ok(markdown.includes(`**${date}** [1](#source-1)`));
    assert.ok(markdown.indexOf(figure) < markdown.indexOf(answer.notes[0]));
    const html = renderToStaticMarkup(
      createElement(Markdown, { skipHtml: true }, markdown),
    );
    assert.ok(html.includes(`<strong>${figure} `));
    assert.ok(html.includes('<a href="#source-1">1</a>'));
    assert.equal(sources[0].period, "2025-12-31");
    const history = routingHistory([{ role: "assistant", content: markdown }]);
    assert.deepEqual(JSON.parse(history[0].content).previousDataSelection, {
      topic: "population",
      areas: ["KU179"],
      year: "2025",
    });
  }
});

void test("emphasis escapes markup, preserves negative and zero values and never creates source links", () => {
  for (const language of languages) {
    const answer = {
      language,
      title: "Recorded weather · 2025",
      notes: ["Missing days are not zero."],
      outcome: "limited" as const,
      rows: [
        {
          area: "KU091",
          name: "Helsinki",
          paragraphs: [
            "Temperature: -10 °C. Rain: 0 mm.",
            "Missing: unavailable. [click](https://evil.invalid) <script>bad</script>",
          ],
          facts: [],
          emphasis: ["-10 °C", "0 mm", "<script>"],
        },
      ],
      sources: [
        { url: "https://evil.invalid", version: "v", period: "latest" },
      ],
    };
    const result = citedAnswer(answer);
    assert.deepEqual(result.sources, []);
    assert.ok(result.markdown.includes("**-10 °C**"));
    assert.ok(result.markdown.includes("**0 mm**"));
    assert.doesNotMatch(result.markdown, /#source-/);
    const html = renderToStaticMarkup(
      createElement(Markdown, { skipHtml: true }, result.markdown),
    );
    assert.match(html, /<ul>/);
    assert.doesNotMatch(html, /<script>|<a /);
    assert.match(html, /Missing: unavailable/);
  }
});

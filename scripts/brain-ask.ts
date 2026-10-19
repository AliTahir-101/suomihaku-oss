import { randomUUID } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import pg from "pg";
import { loadLocalDatabase } from "./local-env";
import { planGuidedQuestion } from "../src/lib/brain/question";
import { executeBrainTool } from "../src/lib/brain/tools";
import { formatBrainAnswer, answerMarkdown } from "../src/lib/brain/answer";

// Guided inputs only. This is not an NLP router and makes no provider calls.
const args = process.argv.slice(2);
const values: Record<string, unknown> = {};
for (let i = 0; i < args.length; i += 2) {
  const key = args[i]?.replace(/^--/, "");
  if (
    !["topic", "areas", "year", "language"].includes(key) ||
    args[i + 1] === undefined ||
    key in values
  )
    throw Error(
      "Use --topic population|weather --areas KU091,KU837 --year 2025 --language fi|sv|en|ru",
    );
  values[key] = key === "areas" ? args[i + 1].split(",") : args[i + 1];
}
// Invalid/ambiguous selections fail before even loading database credentials.
const plan = planGuidedQuestion(values);
const target = loadLocalDatabase();
const db = new pg.Client({
  connectionString: target.connectionString,
  statement_timeout: 3000,
  query_timeout: 4000,
});
const role = "brain_question_" + randomUUID().replaceAll("-", "");
await db.connect();
try {
  await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ");
  await db.query(await readFile("scripts/brain/views.sql", "utf8"));
  await db.query(
    `CREATE ROLE "${role}" NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS`,
  );
  await db.query(`GRANT USAGE ON SCHEMA brain TO "${role}"`);
  await db.query(`GRANT SELECT ON ALL TABLES IN SCHEMA brain TO "${role}"`);
  await db.query(`SET LOCAL ROLE "${role}"`);
  const result = await executeBrainTool(db, plan.name, plan.input);
  const answer = formatBrainAnswer(result, plan.language);
  await mkdir("artifacts", { recursive: true });
  await writeFile(
    "artifacts/brain-answer-" + values.topic + "-" + plan.language + ".md",
    answerMarkdown(answer),
  );
  await writeFile(
    "artifacts/brain-answer-" + values.topic + "-" + plan.language + ".json",
    JSON.stringify({ plan, answer, evidence: result }, null, 2),
  );
  console.log(answerMarkdown(answer));
} finally {
  await db.query("ROLLBACK");
  await db.end();
}

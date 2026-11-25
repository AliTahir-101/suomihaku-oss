import { reviewCallAccounting } from "./brain-review-call-accounting";
import { createJevDecisionModel } from "../src/lib/brain/decision-provider";
/** Budgeted, checkpointed read-only review of the transferred Qwen generation. No activation. */
import { Client } from "pg";
import { readFile, writeFile, mkdir, open, unlink } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { hiddenInput, checkTarget } from "./brain-corpus-promote";
import { loadLocalDatabase } from "./local-env";
import { canonical, hash, diskGuard } from "./corpus-portable";
import { REVISION } from "./brain-qwen-bulk";
import { reserveReview, reviewCost } from "./brain-production-review-budget";
import {
  planPrepared,
  executePrepared,
  preparedRead,
} from "./brain-prepared-session";
import {
  embeddingRequest,
  embeddingVectors,
} from "../src/lib/brain/embedding-contract";
import {
  chatRequest,
  chatContent,
  boundedModelJson,
} from "../src/lib/brain/model-provider";
import { writeEvidenceAnswer } from "../src/lib/brain/evidence-writer";
import { renderCriteriaCoverage } from "../src/lib/brain/criteria-executor";
import {
  MeasureClarification,
  measureClarificationText,
} from "../src/lib/brain/measure-selection";
import type { CriteriaPlan } from "../src/lib/brain/criteria-plan";
import type { structuredChat } from "../src/lib/brain/chat-provider";
import type { BrainLanguage } from "../src/lib/brain/answer";
import type { ChatMessage } from "../src/lib/brain/chat-contract";
const suitePath = "tests/fixtures/brain-production-combined-review.json";
export async function jevCombinedReview(
  connection: string,
  directory: string,
  token: string,
  conversationFilter?: string,
) {
  checkTarget(connection);
  const local = loadLocalDatabase();
  await diskGuard("artifacts");
  const binding = JSON.parse(
      await readFile(join(directory, "binding.json"), "utf8"),
    ),
    { bindingHash, ...signed } = binding;
  if (hash(canonical(signed)) !== bindingHash) throw Error("REVIEW_BINDING");
  const generation = "qwen-" + bindingHash.slice(0, 24),
    output = join(
      directory,
      "combined-jev-review-v2" +
        (conversationFilter ? "-" + conversationFilter : ""),
    );
  if (
    conversationFilter &&
    !["rent-housing", "employment-guidance", "migration-change"].includes(
      conversationFilter,
    )
  )
    throw Error("REVIEW_SCOPE");
  await mkdir(output, { recursive: true });
  const lockPath = join(output, "review.lock"),
    lock = await open(lockPath, "wx");
  await lock.writeFile(
    JSON.stringify({ pid: process.pid, at: new Date().toISOString() }),
  );
  const target = new Client({
      connectionString: connection,
      connectionTimeoutMillis: 15000,
      query_timeout: 10000,
    }),
    ledger = new Client({ connectionString: local.connectionString });
  const env: Record<string, string | undefined> = {
    ...process.env,
    APP_ENV: "local",
    BRAIN_DECISION_PROVIDER: "neon-jev",
    NEON_AI_GATEWAY_TOKEN: token,
    NEON_AI_GATEWAY_BASE_URL:
      "https://ep-example-endpoint.eu-central-1.aws.neon.tech",
    BRAIN_CHAT_PROVIDER: "cloudflare",
    BRAIN_EMBEDDING_PROVIDER: "cloudflare",
    BRAIN_REMOTE_EMBEDDINGS_ENABLED: "true",
    BRAIN_EMBEDDING_REVISION: REVISION,
  };
  try {
    await target.connect();
    await target.query("SET default_transaction_read_only=on");
    await ledger.connect();
    if (
      !(await ledger.query("SELECT pg_try_advisory_lock(747311) AS ok")).rows[0]
        .ok
    )
      throw Error("REVIEW_MODEL_JOB_ACTIVE");
    const g = (
      await target.query(
        'SELECT state,space FROM "BrainCorpusGeneration" WHERE id=$1',
        [generation],
      )
    ).rows[0];
    if (g?.state !== "indexed" || g.space !== binding.space)
      throw Error("REVIEW_GENERATION_NOT_INDEXED");
    const suite = JSON.parse(await readFile(suitePath, "utf8")) as {
      conversations: {
        id: string;
        expectedConcepts: string[];
        questions: Record<BrainLanguage, string[]>;
      }[];
    };
    if (conversationFilter)
      suite.conversations = suite.conversations.filter(
        (c) => c.id === conversationFilter,
      );
    const total = suite.conversations.reduce(
      (n, c) =>
        n +
        Object.values(c.questions).reduce(
          (sum, questions) => sum + questions.length,
          0,
        ),
      0,
    );
    const ref = { generation, id: "6bc7263d944643d25f5fd714" };
    await preparedRead(target, ref, async (checked) => checked.corpus);
    const codeFiles = [
      suitePath,
      "scripts/brain-jev-combined-review-v2.ts",
      "scripts/brain-review-call-accounting.ts",
      "src/lib/brain/decision-provider.ts",
      "src/lib/brain/decision-selection.ts",
      "src/lib/brain/analytical-options.ts",
      "src/lib/brain/preference-order.ts",
      "scripts/brain-production-review-budget.ts",
      "scripts/brain-generation-review-reader.ts",
      "scripts/brain-prepared-session.ts",
      "src/lib/brain/prepared-catalogue.ts",
      "src/lib/brain/criteria-planner.ts",
      "src/lib/brain/criteria-plan.ts",
      "src/lib/brain/criteria-compiler.ts",
      "src/lib/brain/criteria-executor.ts",
      "src/lib/brain/measure-selection.ts",
      "src/lib/brain/semantic-catalogue.ts",
      "src/lib/brain/evidence-writer.ts",
      "src/lib/brain/evidence-answer.ts",
      "src/lib/brain/source-ranking.ts",
      "src/lib/brain/model-provider.ts",
      "src/lib/brain/embedding-contract.ts",
    ];
    const freeze = {
      conversationFilter: conversationFilter ?? null,
      generation,
      bindingHash,
      files: Object.fromEntries(
        await Promise.all(
          codeFiles.map(async (f) => [f, hash(await readFile(f))]),
        ),
      ),
    };
    try {
      const prior = JSON.parse(
        await readFile(join(output, "freeze.json"), "utf8"),
      );
      if (canonical(prior) !== canonical(freeze))
        throw Error("REVIEW_RESUME_DIGEST");
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
      await writeFile(
        join(output, "freeze.json"),
        JSON.stringify(freeze, null, 2),
        { flag: "wx" },
      );
    }
    const results: Record<string, unknown>[] = [];
    let runReserved = 0;
    for (const language of ["en", "fi", "sv", "ru"] as const)
      for (const conversation of suite.conversations) {
        const messages: ChatMessage[] = [];
        let previous: CriteriaPlan | undefined;
        for (const [ordinal, question] of conversation.questions[
          language
        ].entries()) {
          await diskGuard("artifacts");
          const id = `${language}-${conversation.id}-${ordinal}`,
            path = join(output, id + ".json");
          messages.push({ role: "user", content: question });
          try {
            const saved = JSON.parse(await readFile(path, "utf8"));
            if (
              !Number.isSafeInteger(saved.runReserved) ||
              saved.runReserved < runReserved ||
              saved.runReserved > 600000
            )
              throw Error("REVIEW_RESUME_BUDGET");
            runReserved = saved.runReserved;
            results.push(saved);
            if (saved.plan) previous = saved.plan;
            if (saved.markdown)
              messages.push({ role: "assistant", content: saved.markdown });
            continue;
          } catch (e) {
            if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
          }
          // One attempt per saved turn. A crash after spending is held for review, not silently retried.
          await writeFile(
            join(output, id + ".attempt"),
            new Date().toISOString(),
            { flag: "wx" },
          );
          const started = Date.now(),
            signal = AbortSignal.timeout(180000),
            trace: unknown[] = [];
          const accounting = reviewCallAccounting();
          const request = async (
            kind: "chat" | "query",
            r:{url:string;headers:Record<string,string>;body:string},
          ) => {
            accounting.attempt(kind, signal);
            signal.throwIfAborted();
            const cost = reviewCost(kind, Buffer.byteLength(r.body));
            if (runReserved + cost > 600000) throw Error("REVIEW_RUN_BUDGET");
            const budget = await reserveReview(
              ledger,
              env.CF_ACCOUNT_ID!,
              kind,
              Buffer.byteLength(r.body),
            );
            runReserved += budget.cost;
            const response = await fetch(r.url, {
              method: "POST",
              headers: r.headers,
              body: r.body,
              redirect: "error",
              signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
            });
            const raw = await boundedModelJson(response, 262144);
            trace.push({
              kind,
              budget,
              providerUsage: (raw as { usage?: unknown }).usage ?? null,
            });
            return raw;
          };
          const generate: typeof structuredChat = async (
            system,
            history,
            schema,
            _signal,
            _admin,
            tokens = 512,
          ) => {
            if (tokens !== 512) throw Error("REVIEW_OUTPUT_BUDGET");
            const r = chatRequest(
              env,
              [{ role: "system", content: system }, ...history],
              schema,
            );
            const result = JSON.parse(
              chatContent("cloudflare", await request("chat", r)),
            );
            trace.push({ stage: system.slice(0, 55), result });
            return result;
          };
          let result: Record<string, unknown> = {
            id,
            language,
            conversation: conversation.id,
            ordinal,
            question,
          };
          try {
            const decisionModel = createJevDecisionModel(env, {
              reserve: async (bytes, s) => {
                s.throwIfAborted();
                accounting.attempt("decision", s);
                const cost = reviewCost("decision", bytes);
                if (runReserved + cost > 600000)
                  throw Error("REVIEW_RUN_BUDGET");
                const budget = await reserveReview(
                  ledger,
                  env.CF_ACCOUNT_ID!,
                  "decision",
                  bytes,
                );
                runReserved += budget.cost;
                trace.push({ kind: "decision-reservation", budget });
              },
              trace: (event) => trace.push({ stage: "jev-decision", ...event }),
            });
            const providers = {
              generate,
              decide: async (
                task: Parameters<typeof decisionModel>[0],
                s: AbortSignal,
              ) => {
                const result = await decisionModel(task, s);
                trace.push({
                  stage: "jev-choice",
                  purpose: task.purpose,
                  result,
                });
                return result;
              },
              trace: (event: Record<string, unknown>) => trace.push(event),
              embed: async (queries: string[]) => {
                const r = embeddingRequest(env, queries, "query");
                if (r.space !== binding.space)
                  throw Error("REVIEW_QUERY_SPACE");
                return {
                  space: r.space,
                  vectors: embeddingVectors(
                    "cloudflare",
                    await request("query", r),
                    queries.length,
                    1024,
                  ),
                };
              },
            };
            const plan = await planPrepared(
              target,
              ref,
              messages,
              language,
              signal,
              providers,
              previous,
            );
            result.plan = plan;
            previous = plan;
            const execution = await executePrepared(
              target,
              ref,
              plan,
              messages,
              language,
              signal,
              providers,
            );
            result.execution = execution;
            result.expectedConcepts = conversation.expectedConcepts;
            result.expectedConceptsPresent =
              conversation.expectedConcepts.every((concept) =>
                plan.criteria.some((c) => c.concept === concept),
              );
            const hasEvidence = !!(
              execution.data.length || execution.web.length
            );
            const answer = hasEvidence
              ? await writeEvidenceAnswer(
                  execution.data,
                  execution.web,
                  messages,
                  language,
                  signal,
                  true,
                  generate,
                  undefined,
                  execution.outcomes,
                )
              : { markdown: "", sources: [] };
            const fallbackPrefixes = [
              "I could not reliably combine",
              "En pystynyt yhdistämään",
              "Jag kunde inte tillförlitligt",
              "Не удалось надёжно объединить",
            ];
            result.outcome = !hasEvidence
              ? "no-evidence"
              : fallbackPrefixes.some((p) => answer.markdown.startsWith(p))
                ? "safe-fallback"
                : "narrated-needs-human-review";
            result.partial = execution.outcomes.some(
              (o) => o.status !== "evidence",
            );
            result.answer = answer;
            result.markdown = [
              answer.markdown,
              renderCriteriaCoverage(execution.outcomes, language),
            ]
              .filter(Boolean)
              .join("\n\n");
          } catch (e) {
            if (e instanceof MeasureClarification) {
              result = {
                ...result,
                outcome: "clarification",
                clarification: e.options,
                markdown: measureClarificationText(e.options, language),
              };
            } else
              result = {
                ...result,
                outcome: "error",
                error:
                  e instanceof Error && /^[A-Z0-9_: -]+$/.test(e.message)
                    ? e.message
                    : "REVIEW_ERROR_DETAILS_WITHHELD",
              };
          }
          if (!result.markdown)
            result.markdown = "The request could not be completed.";
          messages.push({
            role: "assistant",
            content: String(result.markdown),
          });
          result = {
            ...result,
            elapsedMs: Date.now() - started,
            ...accounting.snapshot(),
            runReserved,
            trace,
          };
          await writeFile(path, JSON.stringify(result, null, 2), {
            flag: "wx",
          });
          results.push(result);
          await writeFile(
            join(output, "summary.json"),
            JSON.stringify(
              {
                state: "running",
                runReserved,
                completed: results.length,
                total,
                generation,
                publicChatEnabled: false,
                results: results.map(({ id, language, outcome, error }) => ({
                  id,
                  language,
                  outcome,
                  error,
                })),
              },
              null,
              2,
            ),
          );
        }
      }
    const summary = {
      state: "complete-owner-review-required",
      runReserved,
      completed: results.length,
      total,
      generation,
      publicChatEnabled: false,
      factualAccuracyCertified: false,
      publicAppTested: false,
      perLanguage: Object.fromEntries(
        ["en", "fi", "sv", "ru"].map((language) => [
          language,
          results
            .filter((r) => r.language === language)
            .reduce<Record<string, number>>((a, r) => {
              const key = String(r.outcome);
              a[key] = (a[key] ?? 0) + 1;
              return a;
            }, {}),
        ]),
      ),
    };
    await writeFile(
      join(output, "summary.json"),
      JSON.stringify(summary, null, 2),
    );
    return summary;
  } finally {
    await target.end();
    await ledger.end();
    await lock.close();
    await unlink(lockPath);
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  let connection = "",
    token = "";
  try {
    connection = await hiddenInput();
    token = await hiddenInput();
    console.log(
      JSON.stringify(
        await jevCombinedReview(
          connection,
          resolve(process.argv[2]),
          token,
          process.argv[3],
        ),
      ),
    );
  } finally {
    connection = "";
    token = "";
  }
}

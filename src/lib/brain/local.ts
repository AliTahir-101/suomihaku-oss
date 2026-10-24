import type { AnnualComparison } from "./public-chat-contract";
import {
  checkedServiceChoice,
  type ServiceReviewer,
} from "./service-discovery";
import { findHybridServices } from "./ptv-hybrid";
import { embedTexts } from "./embedding-provider";
import { publicSelection } from "./public-chat-contract";
import { isPublicTopic } from "./public-chat-contract";
import { publicChatAnswer } from "./public-chat";
import { citedAnswer } from "./chat-result";
import "server-only";
import pg from "pg";
import { brainLocalConnection } from "./local-policy";
import { planGuidedQuestion } from "./question";
import { executeBrainTool } from "./tools";
import { formatBrainAnswer } from "./answer";
let running = 0;
export async function withBrainDatabase<T>(
  read: (db: pg.Client) => Promise<T>,
) {
  const connectionString = brainLocalConnection(process.env);
  if (running >= 2) throw Error("BRAIN_BUSY");
  running++;
  const db = new pg.Client({
    connectionString,
    connectionTimeoutMillis: 2000,
    statement_timeout: 3000,
    query_timeout: 4000,
  });
  try {
    await db.connect();
    await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    await db.query("SET LOCAL transaction_timeout='10s'");
    const result = await read(db);
    await db.query("COMMIT");
    return result;
  } finally {
    await db.end().catch(() => {});
    running--;
  }
}

export async function localBrainAnswer(input: unknown) {
  const plan = planGuidedQuestion(input);
  return withBrainDatabase(async (db) =>
    formatBrainAnswer(
      await executeBrainTool(db, plan.name, plan.input),
      plan.language,
    ),
  );
}
export async function localChatRead(
  input: AnnualComparison & {
    topic: string;
    areas: string[];
    year: string;
    detail?: string;
    language: import("./answer").BrainLanguage;
  },
  reviewServices?: ServiceReviewer,
  retrievalQuestion?: string,
) {
  if (isPublicTopic(input.topic)) {
    const { language, ...selection } = input;
    if (selection.topic === "services") {
      if (!reviewServices) throw Error("PTV_RELEVANCE_REVIEW_REQUIRED");
      const p = publicSelection(selection);
      const query = [
        p.detail.replaceAll("|", " "),
        retrievalQuestion?.slice(0, 600),
      ]
        .filter(Boolean)
        .join(" ");
      const embedding = await embedTexts(
        [query],
        "query",
        AbortSignal.timeout(35000),
        true,
      );
      const shortlist = await withBrainDatabase((db) =>
        findHybridServices(
          db,
          p,
          query,
          language,
          embedding.space,
          embedding.vectors[0],
        ),
      );
      // Release the database transaction/connection before waiting on the model.
      const reviewCandidates = shortlist.candidates;
      const chosen = reviewCandidates.length
        ? checkedServiceChoice(
            await reviewServices(p, reviewCandidates),
            reviewCandidates,
          )
        : [];
      return withBrainDatabase((db) =>
        publicChatAnswer(db, selection, language, {
          candidates: chosen,
          truncated:
            shortlist.truncated || shortlist.candidates.length > chosen.length,
        }),
      );
    }
    return withBrainDatabase((db) => publicChatAnswer(db, selection, language));
  }
  return citedAnswer(await localBrainAnswer(input));
}

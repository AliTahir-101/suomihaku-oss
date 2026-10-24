import { loadLocalDatabase } from "./local-env";
import pg from "pg";
import { statfs, writeFile } from "node:fs/promises";
import {
  ptvDescription,
  ptvDocumentId,
} from "../src/lib/brain/ptv-description";
import { embeddingRequest } from "../src/lib/brain/embedding-contract";
import { serviceSearchPlan } from "../src/lib/brain/service-discovery";
import { embedTexts } from "../src/lib/brain/embedding-provider";
const local = loadLocalDatabase();
if (
  process.env.BRAIN_CHAT_ENABLED !== "false" ||
  (process.env.BRAIN_EMBEDDING_PROVIDER ?? "ollama") !== "ollama"
)
  throw Error("LOCAL_DISABLED_CHAT_REQUIRED");
const db = new pg.Client({ connectionString: local.connectionString });
await db.connect();
const space = embeddingRequest(process.env, ["description"], "document").space;
const limit = Number(
  process.argv.find((x) => x.startsWith("--limit="))?.split("=")[1] ?? 250,
);
if (!Number.isInteger(limit) || limit < 1 || limit > 2500)
  throw Error("PTV_BATCH_BOUND");
const area = process.argv.find((x) => x.startsWith("--area="))?.split("=")[1];
const scope = area
  ? serviceSearchPlan({
      topic: "services",
      areas: [area],
      year: "latest",
      detail: "public services",
    }).values
  : null;
const report = {
  startedAt: new Date().toISOString(),
  finishedAt: "",
  build: "",
  space,
  materialized: 0,
  unchanged: 0,
  held: 0,
  indexed: 0,
  chunks: 0,
  failures: [] as { id: string; error: string }[],
  counts: [] as unknown[],
};
async function disk() {
  const d = await statfs(".");
  if (d.bavail * d.bsize < 5 * 1024 ** 3) throw Error("PTV_DISK_RESERVE");
}
let locked = false;
try {
  const lock = await db.query("SELECT pg_try_advisory_lock(747297) AS locked");
  if (!lock.rows[0].locked) throw Error("PTV_INDEX_ALREADY_ACTIVE");
  locked = true;
  await disk();
  const builds = await db.query(
    `SELECT b.id,b."publishedAt" FROM "PtvCatalogue" c JOIN "PtvBuild" b ON b.id=c."currentBuildId" WHERE c.key='finland-v1-live' AND b.status='published'`,
  );
  if (builds.rows.length !== 1) throw Error("PTV_PUBLISHED_BUILD_REQUIRED");
  const build = builds.rows[0];
  report.build = build.id;
  if (process.argv.includes("--materialize")) {
    let cursor = "";
    while (true) {
      await disk();
      const rows = await db.query(
        `SELECT e."contentId" AS id,e."organizationId" AS publisher,e.payload->>'publishedAt' AS published,
 (SELECT jsonb_object_agg(v.key,jsonb_build_object('name',v.value->'name','summary',v.value->'summary','description',v.value->'description','instructions',v.value->'instructions','conditions',v.value->'conditions')) FROM jsonb_each(e.payload->'languageVersions') v WHERE v.key IN ('fi','sv','en','ru')) AS versions
 FROM "PtvEntity" e WHERE e."buildId"=$1 AND e.entity='service' AND e."contentId">$2 ORDER BY e."contentId" LIMIT 100`,
        [build.id, cursor],
      );
      if (!rows.rows.length) break;
      cursor = rows.rows.at(-1).id;
      for (const r of rows.rows)
        for (const [language, raw] of Object.entries(r.versions ?? {})) {
          const id = ptvDocumentId(build.id, r.id, language, space);
          let prepared;
          let error: string | null = null;
          try {
            prepared = ptvDescription(raw, language);
          } catch (e) {
            error = e instanceof Error ? e.message : "PTV_EXTRACTION";
            report.held++;
          }
          const existing = await db.query(
            'SELECT fingerprint,status FROM "BrainPtvDocument" WHERE id=$1',
            [id],
          );
          if (existing.rows.length) {
            if (
              prepared &&
              existing.rows[0].fingerprint !== prepared.fingerprint
            )
              throw Error("PTV_SNAPSHOT_CHANGED");
            report.unchanged++;
            continue;
          }
          await db.query("BEGIN");
          try {
            await db.query(
              `INSERT INTO "BrainPtvDocument"(id,"buildId","serviceId",language,title,"publisherId","sourceUrl","sourcePublishedAt","snapshotPublishedAt",fingerprint,sections,status,error,space) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13,$14)`,
              [
                id,
                build.id,
                r.id,
                language,
                prepared?.title ?? "Unavailable description",
                r.publisher ?? "",
                `https://www.suomi.fi/services/${r.id}`,
                r.published,
                build.publishedAt,
                prepared?.fingerprint ?? "",
                JSON.stringify(prepared?.sections ?? []),
                prepared ? "pending" : "held",
                error,
                space,
              ],
            );
            if (prepared)
              for (const [ordinal, text] of prepared.chunks.entries())
                await db.query(
                  'INSERT INTO "BrainPtvChunk"(id,"documentId",ordinal,text,language) VALUES($1,$2,$3,$4,$5)',
                  [id + ":" + ordinal, id, ordinal, text, language],
                );
            await db.query("COMMIT");
            report.materialized++;
          } catch (e) {
            await db.query("ROLLBACK");
            throw e;
          }
        }
      console.log(
        JSON.stringify({
          phase: "materialize",
          materialized: report.materialized,
          held: report.held,
        }),
      );
    }
  }
  if (process.argv.includes("--embed"))
    for (let n = 0; n < limit; n++) {
      await disk();
      const rows = scope
        ? await db.query(
            `SELECT d.id FROM "BrainPtvDocument" d JOIN brain.service_directory s ON s.service_id=d."serviceId" AND s.build_id=d."buildId" WHERE d."buildId"=$1 AND d.space=$2 AND d.status='pending' AND (s.area_type='WholeCountry' OR (s.area_type='WholeCountryExceptAland' AND $3<>'21') OR $4=ANY(s.municipalities) OR $3=ANY(s.regions) OR s.counties && $5::text[]) ORDER BY ($4=ANY(s.municipalities)) DESC,(s.area_type='LimitedArea') DESC,d.id LIMIT 1`,
            [build.id, space, scope[1], scope[2], scope[3]],
          )
        : await db.query(
            `SELECT id FROM "BrainPtvDocument" WHERE "buildId"=$1 AND space=$2 AND status='pending' ORDER BY id LIMIT 1`,
            [build.id, space],
          );
      if (!rows.rows.length) break;
      const id = rows.rows[0].id;
      const chunks = await db.query(
        'SELECT id,text FROM "BrainPtvChunk" WHERE "documentId"=$1 ORDER BY ordinal LIMIT 97',
        [id],
      );
      if (!chunks.rows.length || chunks.rows.length > 96)
        throw Error("PTV_CHUNK_BOUND");
      const vectors: number[][] = [];
      try {
        for (let i = 0; i < chunks.rows.length; i += 4) {
          const result = await embedTexts(
            chunks.rows.slice(i, i + 4).map((r) => r.text),
            "document",
            AbortSignal.timeout(35000),
            true,
          );
          if (result.space !== space) throw Error("PTV_EMBEDDING_SPACE");
          vectors.push(...result.vectors);
        }
        await db.query("BEGIN");
        const active = await db.query(
          'SELECT 1 FROM "PtvCatalogue" WHERE key=$1 AND "currentBuildId"=$2',
          ["finland-v1-live", build.id],
        );
        if (!active.rows.length) throw Error("PTV_BUILD_CHANGED");
        for (let i = 0; i < vectors.length; i++)
          await db.query(
            'UPDATE "BrainPtvChunk" SET embedding=$1::vector WHERE id=$2',
            [JSON.stringify(vectors[i]), chunks.rows[i].id],
          );
        await db.query(
          `UPDATE "BrainPtvDocument" SET status='ready',error=NULL,"indexedAt"=now() WHERE id=$1`,
          [id],
        );
        await db.query("COMMIT");
        report.indexed++;
        report.chunks += vectors.length;
        console.log(
          JSON.stringify({
            phase: "embed",
            indexed: report.indexed,
            chunks: report.chunks,
          }),
        );
      } catch (e) {
        await db.query("ROLLBACK");
        report.failures.push({
          id,
          error: e instanceof Error ? e.message : "PTV_INDEX_FAILED",
        });
        throw e;
      }
    }
} finally {
  if (locked) {
    if (report.materialized || report.indexed) {
      await db.query('ANALYZE "BrainPtvDocument"');
      await db.query('ANALYZE "BrainPtvChunk"');
    }
    report.finishedAt = new Date().toISOString();
    report.counts = (
      await db.query(
        'SELECT language,status,count(*)::int AS documents FROM "BrainPtvDocument" WHERE "buildId"=$1 AND space=$2 GROUP BY language,status ORDER BY language,status',
        [report.build, space],
      )
    ).rows;
    await writeFile(
      "artifacts/ptv-index-latest.json",
      JSON.stringify(report, null, 2),
    );
    await writeFile(
      "artifacts/ptv-index-" + report.startedAt.replaceAll(":", "-") + ".json",
      JSON.stringify(report, null, 2),
    );
    console.log(JSON.stringify(report));
  }
  await db.end();
}

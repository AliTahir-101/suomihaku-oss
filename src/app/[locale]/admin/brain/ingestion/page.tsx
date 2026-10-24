import styles from "./ingestion.module.css";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import Link from "next/link";
import { currentIdentity } from "@/lib/auth";
import { serverLocale } from "@/lib/i18n-server";
import { withDatabase } from "@/lib/db";
import { ingestionState } from "@/lib/brain/ingestion/store";
import {
  ingestionJob,
  sourceFor,
  localIngestion,
} from "@/lib/brain/ingestion/policy";
import { ingestionCopy } from "@/lib/brain/ingestion/copy";
import { queueJob } from "@/lib/jobs";
export const metadata = { robots: { index: false, follow: false } };
async function change(form: FormData) {
  "use server";
  localIngestion();
  const user = await currentIdentity();
  if (!user?.admin) notFound();
  const action = String(form.get("action"));
  await withDatabase(async (db) => {
    if (action === "run")
      await queueJob(db, user.id, false, ingestionJob, "live");
    else {
      const source = sourceFor(String(form.get("source")));
      if (action === "pause" || action === "resume")
        await db.brainIngestSource.update({
          where: { id: source.id },
          data: { enabled: action === "resume" },
        });
      else if (action === "refresh")
        await db.brainIngestNode.updateMany({
          where: {
            sourceId: source.id,
            kind: { in: ["robots", "sitemap"] },
            state: { not: "leased" },
          },
          data: { dueAt: new Date(), state: "queued" },
        });
      else throw Error("INGEST_ACTION");
    }
    await db.auditEvent.create({
      data: {
        actorId: user.id,
        action: "brain.ingestion." + action,
        target: String(form.get("source") ?? ingestionJob),
        detail: { local: true },
      },
    });
  });
  revalidatePath("/[locale]/admin/brain/ingestion", "page");
}
export default async function Page() {
  if (process.env.APP_ENV !== "local") notFound();
  const lang = await serverLocale(),
    c = ingestionCopy[lang];
  const user = await currentIdentity();
  if (!user) redirect(`/${lang}/signin`);
  if (!user.admin) notFound();
  const data = await withDatabase(ingestionState);
  return (
    <section className={`container secondary-page ${styles.page}`}>
      <Link href={`/${lang}/admin/brain`}>{c.back}</Link>
      <h1>{c.title}</h1>
      <p>{c.intro}</p>
      <p>
        {c.budget}:{" "}
        {data.budget
          ? `${(data.budget.chargedMs / 3600000).toFixed(3)} / ${(data.budget.limitMs / 3600000).toFixed(0)} h · ${new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", year: "numeric" }).format(data.budget.endsAt)}`
          : c.missing}
        {data.budget?.halted ? ` · ${c.off}` : ""}
      </p>
      <form action={change}>
        <button className="primary-button" name="action" value="run">
          {c.run}
        </button>
      </form>
      <div
        className={styles.table}
        tabIndex={0}
        role="region"
        aria-label={c.source}
      >
        <table>
          <thead>
            <tr>
              {[
                c.source,
                c.state,
                c.known,
                c.indexed,
                c.pending,
                c.blocked,
              ].map((t) => (
                <th key={t} style={{ padding: "0.7rem" }}>
                  {t}
                </th>
              ))}
              <th aria-label={c.state} />
            </tr>
          </thead>
          <tbody>
            {data.sources.map((s) => {
              const rows = s.counts.filter((r) => r.kind === "page"),
                total = rows.reduce((n, r) => n + r.count, 0),
                indexed = rows.reduce((n, r) => n + r.indexed, 0),
                pending =
                  rows
                    .filter((r) =>
                      ["queued", "retry", "leased"].includes(r.state),
                    )
                    .reduce((n, r) => n + r.count, 0) +
                  rows.reduce((n, r) => n + r.due, 0);
              return (
                <tr key={s.id}>
                  <th style={{ padding: "0.7rem" }}>{s.name}</th>
                  <td>{s.enabled ? c.on : c.off}</td>
                  <td>{total}</td>
                  <td>{indexed}</td>
                  <td>{pending}</td>
                  <td>
                    {rows
                      .filter((r) => r.state === "blocked")
                      .reduce((n, r) => n + r.count, 0)}
                  </td>
                  <td>
                    <form action={change} className={styles.actions}>
                      <input type="hidden" name="source" value={s.id} />
                      <button
                        className={styles.action}
                        name="action"
                        value={s.enabled ? "pause" : "resume"}
                      >
                        {s.enabled ? c.pause : c.resume}
                      </button>
                      <button
                        className={styles.action}
                        name="action"
                        value="refresh"
                      >
                        {c.refresh}
                      </button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p>
        {data.pageLimit === null ? c.unboundedNote : c.note.replace(
          "{limit}",
          new Intl.NumberFormat(lang).format(data.pageLimit),
        )}
      </p>
      <h2>{c.failures}</h2>
      <ul>
        {data.failures.map((f, i) => (
          <li key={i}>
            <a href={f.url} target="_blank" rel="noopener noreferrer">
              {f.sourceId}: {new URL(f.url).pathname}
            </a>{" "}
            — {f.error}
          </li>
        ))}
      </ul>
    </section>
  );
}

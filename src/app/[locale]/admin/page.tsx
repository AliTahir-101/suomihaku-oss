import type { SyncState } from "@/lib/ptv/national-reconcile";
import {
  isAgeMeasure,
  ageIndicators,
  languageIndicators,
} from "@/lib/statistics/indicators";
import { notFound, redirect } from "next/navigation";
import { currentIdentity } from "@/lib/auth";
import { withDatabase } from "@/lib/db";
import { JobControls } from "@/components/job-controls";
import { populationJob, jobKeys } from "@/lib/jobs";
export default async function AdminPage() {
  const user = await currentIdentity();
  if (!user) redirect("/en/signin");
  if (!user.admin) notFound();
  const data = await withDatabase(async (db) => ({
    schedules: await db.jobSchedule.findMany({
      where: { key: { in: jobKeys } },
      orderBy: { key: "desc" },
    }),
    runs: await db.jobRun.findMany({
      where: { jobKey: { in: jobKeys } },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    nationalBuilds: await db.ptvBuild.findMany({
      orderBy: { startedAt: "desc" },
      take: 10,
      include: { _count: { select: { records: true } } },
    }),
    directorySyncs: await db.directorySync.findMany({
      orderBy: { startedAt: "desc" },
      take: 10,
    }),
    catalogues: await db.serviceCatalogue.findMany({
      include: { currentVersion: true },
    }),
    originDatasets: await db.statisticDataset.findMany({
      where: { key: { startsWith: "origins-" } },
      orderBy: { key: "asc" },
      select: {
        key: true,
        lastCheckedAt: true,
        currentVersion: {
          select: { id: true, sourceUpdatedAt: true, retrievedAt: true },
        },
      },
    }),
    syncs: await db.statisticSync.findMany({
      orderBy: { startedAt: "desc" },
      take: 10,
    }),
    datasets: await db.statisticDataset.findMany({
      where: { NOT: { key: { startsWith: "origins-" } } },
      include: {
        currentVersion: {
          include: {
            observations: {
              where: { countryCode: "SSS", ageCode: "SSS" },
              orderBy: [{ areaCode: "asc" }, { period: "asc" }],
              take: 24,
            },
          },
        },
      },
    }),
  }));
  return (
    <section className="container secondary-page">
      <p className="eyebrow">ADMINISTRATION</p>
      <h1>Keep Suomihaku healthy.</h1>
      <p>
        Signed in as {user.email}. Admin permissions are checked on every
        request.
      </p>
      <p>
        Schedules run while the separate background runner is active. No cloud
        scheduler is deployed yet.
      </p>
      {data.schedules.map((schedule) => (
        <section
          className="coming-panel"
          key={schedule.key}
          aria-label={schedule.key}
        >
          <h2>
            {schedule.key.startsWith("statfin-origins-")
              ? "Origin statistics · " +
                schedule.key.slice("statfin-origins-".length)
              : schedule.key === "ptv-finland-import"
                ? "Suomi.fi PTV: all-Finland linked directory"
                : schedule.key === "ptv-helsinki-import"
                  ? "Suomi.fi PTV: Helsinki services importer"
                  : schedule.key === populationJob
                    ? "Statistics Finland: population validation"
                    : schedule.key === "statfin-municipalities-import"
                      ? "Statistics Finland: municipality importer"
                      : schedule.key === "statfin-age-import"
                        ? "Statistics Finland: age groups importer"
                        : schedule.key === "statfin-language-import"
                          ? "Statistics Finland: language demographics importer"
                          : schedule.key === "statfin-languages-import"
                            ? "Statistics Finland: named languages importer"
                            : "Statistics Finland: population importer"}
          </h2>
          <p>
            {schedule.key.startsWith("statfin-origins-")
              ? "Imports 2020–2025 one annual snapshot per tick. Continue with the background runner. Each year publishes atomically; source dates may differ across years. Age breakdowns are only available nationally and regionally."
              : schedule.key === "ptv-finland-import"
                ? "Resumable imports of services, organisations, service channels, connections and shared descriptions across Finland. Each tick saves up to ten pages. The previous directory remains available until publication. Run again to resume a transient failure."
                : schedule.key === "ptv-helsinki-import"
                  ? "Imports Helsinki-scoped services with English descriptions. This pilot excludes national-only and region-only coverage. Fixture mode uses a three-service sample; live mode requires a server API key."
                  : schedule.key === populationJob
                    ? "Checks the captured sample without publishing data."
                    : "Imports the approved year-end indicators for this job across its configured areas. Fixture and live snapshots are kept separate; failed imports retain the last good snapshot."}
          </p>
          <p>
            Next due (UTC):{" "}
            {schedule.enabled ? schedule.nextRunAt.toISOString() : "Disabled"}
          </p>
          <JobControls
            jobKey={schedule.key}
            sourceMode={schedule.sourceMode === "live" ? "live" : "fixture"}
            enabled={schedule.enabled}
            intervalHours={schedule.intervalHours}
            revision={schedule.revision}
          />
        </section>
      ))}
      <h2>Recent runs</h2>
      <div
        className="table-scroll"
        role="region"
        aria-label="Job run history"
        tabIndex={0}
      >
        <table>
          <caption>Most recent jobs</caption>
          <thead>
            <tr>
              <th>Requested (UTC)</th>
              <th>Job / source</th>
              <th>Status</th>
              <th>Result</th>
            </tr>
          </thead>
          <tbody>
            {data.runs.map((run) => (
              <tr key={run.id}>
                <td>{run.createdAt.toISOString()}</td>
                <td>
                  {run.jobKey} / {run.sourceMode}
                </td>
                <td>{run.status}</td>
                <td>
                  {run.result
                    ? JSON.stringify(run.result)
                    : (run.errorCode ?? "Awaiting runner")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2>Import checks</h2>
      <ul>
        {data.syncs.map((sync) => (
          <li key={sync.id}>
            {sync.startedAt.toISOString()} · {sync.sourceMode} · {sync.status}
            {sync.errorCode ? " · " + sync.errorCode : ""}
          </li>
        ))}
      </ul>
      <h2>National PTV progress</h2>
      <ul>
        {data.nationalBuilds.map((b) => (
          <li key={b.id}>
            {b.catalogueKey} · {b.status} · {b._count.records} records saved ·
            {b.entityIndex === 5
              ? `${(b.syncState as SyncState).phase === "verify" ? "Final source verification" : "Catching up source changes"} · resource ${Math.min(5, ((b.syncState as SyncState).index ?? 0) + 1)}/5`
              : `resource ${b.entityIndex + 1}/5 · pass ${b.reconciliationPass}/3 · next page ${b.nextPage}`}
            {b.expectedTotal !== null
              ? " · resource total " + b.expectedTotal
              : ""}{" "}
            · {b.errorCode ?? "No error"}
          </li>
        ))}
      </ul>
      <h2>PTV directory checks</h2>
      <p>
        <a className="text-link" href="/en/services">
          Preview the service directory
        </a>
        . Source: Suomi.fi PTV v12 (beta), CC0. Service descriptions are
        provided by their publishers.
      </p>
      <ul>
        {data.directorySyncs.map((sync) => (
          <li key={sync.id}>
            {sync.startedAt.toISOString()} · {sync.sourceMode} · {sync.status}{" "}
            {sync.errorCode}
          </li>
        ))}
      </ul>
      {data.catalogues.map((c) => (
        <p key={c.key}>
          {c.key}: {c.currentVersion?.recordCount ?? 0} services · Last checked:{" "}
          {c.lastCheckedAt?.toISOString() ?? "Never"} · Version:{" "}
          {c.currentVersionId ?? "None"}
        </p>
      ))}
      <h2>Origin snapshots</h2>
      <p>
        <a className="text-link" href="/en/statistics/origins">
          Explore arrivals and countries of birth
        </a>
        . Annual snapshots are listed independently; source revision dates can
        differ.
      </p>
      <ul>
        {data.originDatasets.map((dataset) => (
          <li key={dataset.key}>
            {dataset.key} · Last checked:{" "}
            {dataset.lastCheckedAt?.toISOString() ?? "Never"} · Source updated:{" "}
            {dataset.currentVersion?.sourceUpdatedAt.toISOString() ??
              "Not published"}{" "}
            · Version: {dataset.currentVersion?.id ?? "None"}
          </li>
        ))}
      </ul>
      <h2>Published population snapshots</h2>
      <p>
        Source:{" "}
        <a
          className="text-link"
          href="https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11ra.px/"
        >
          Statistics Finland, population structure (11ra)
        </a>
        . CC BY 4.0. Population on 31 December; regional classification: 1
        January 2026.
      </p>
      {data.datasets.map((dataset) => (
        <section key={dataset.key}>
          <h3>{dataset.key}</h3>
          <p>
            Last checked: {dataset.lastCheckedAt?.toISOString() ?? "Never"} ·
            Version: {dataset.currentVersionId ?? "None"}
          </p>
          {dataset.currentVersion && (
            <>
              <p>
                Source updated:{" "}
                {dataset.currentVersion.sourceUpdatedAt.toISOString()} ·
                Retrieved: {dataset.currentVersion.retrievedAt.toISOString()}
              </p>
              <table>
                <caption>Published statistics (first 24 observations)</caption>
                <thead>
                  <tr>
                    <th>Area code</th>
                    <th>Year</th>
                    <th>Measure / language</th>
                    <th>Value</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {dataset.currentVersion.observations.map((row) => (
                    <tr key={row.coordinate}>
                      <td>{row.areaCode}</td>
                      <td>{row.period}</td>
                      <td>
                        {[...ageIndicators, ...languageIndicators].find(
                          (i) => i.code === row.measureCode,
                        )?.label ?? "Population"}{" "}
                        ({isAgeMeasure(row.measureCode) ? "%" : "people"}) /{" "}
                        {row.languageCode}
                      </td>
                      <td>{row.value?.toString() ?? "Unavailable"}</td>
                      <td>{row.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </section>
      ))}
      {!data.datasets.length && <p>No snapshot published yet.</p>}
    </section>
  );
}

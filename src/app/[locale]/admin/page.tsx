import { refreshHealth } from "@/lib/refresh-health";
import { serverLocale } from "@/lib/i18n-server";
import { getTranslator } from "@/lib/i18n-server";
import { readAdminStatistics } from "@/lib/statistics/admin-summary";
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
  const tr = await getTranslator();
  const routeLocale = await serverLocale();
  const user = await currentIdentity();
  if (!user) redirect(`/${routeLocale}/signin`);
  if (!user.admin) notFound();
  const data = await withDatabase(async (db) => ({
    health: await refreshHealth(db),
    alert: await db.appMetadata.findUnique({
      where: { key: "refresh-alert:" + new Date().toISOString().slice(0, 10) },
    }),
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
    datasets: await readAdminStatistics(db),
  }));
  return (
    <section className="container secondary-page">
      <p className="eyebrow">{tr("ADMINISTRATION")}</p>
      <h1>{tr("Keep Suomihaku healthy.")}</h1>
      <p>
        {tr("Signed in as")} {user.email}
        {tr(". Admin permissions are checked on every request.")}
      </p>
      <p>
        {tr(
          "Schedules require an active background runner. When idle, the hosted runner may take about 17 minutes to pick up a newly queued job.",
        )}
      </p>
      <section className="coming-panel" aria-label={tr("Refresh health")}>
        <h2>{tr("Refresh health")}</h2>
        <p role="status">
          {data.health.runnerStale
            ? tr(
                "Refresh runner is not reporting. Check the background runner.",
              )
            : tr("Refresh runner is reporting.")}
        </p>
        <p>
          {tr("Last runner check")}:{" "}
          {data.health.lastTick?.toISOString() ?? tr("Unavailable")}
        </p>
        <p>
          {tr("Jobs needing attention")}: {data.health.failures.length}
        </p>
        {data.health.failures.map((f) => (
          <p key={f.id}>
            {f.jobKey}: {f.errorCode ?? "IMPORT_FAILED"}
          </p>
        ))}
        {data.alert && (
          <p>
            {tr("Email alert status")}: {data.alert.value}
          </p>
        )}
      </section>
      {data.schedules.map((schedule) => (
        <section
          className="coming-panel"
          key={schedule.key}
          aria-label={schedule.key}
        >
          <h2>
            {schedule.key.startsWith("statfin-origins-")
              ? tr("Origin statistics · ") +
                schedule.key.slice("statfin-origins-".length)
              : schedule.key === "ptv-finland-import"
                ? tr("Suomi.fi PTV: all-Finland linked directory")
                : schedule.key === "ptv-helsinki-import"
                  ? tr("Suomi.fi PTV: Helsinki services importer")
                  : schedule.key === populationJob
                    ? tr("Statistics Finland: population validation")
                    : schedule.key === "statfin-municipalities-import"
                      ? tr("Statistics Finland: municipality importer")
                      : schedule.key === "statfin-age-import"
                        ? tr("Statistics Finland: age groups importer")
                        : schedule.key === "statfin-language-import"
                          ? tr(
                              "Statistics Finland: language demographics importer",
                            )
                          : schedule.key === "statfin-languages-import"
                            ? tr("Statistics Finland: named languages importer")
                            : tr("Statistics Finland: population importer")}
          </h2>
          <p>
            {schedule.key.startsWith("statfin-origins-")
              ? tr(
                  "Imports 2020–2025 one annual snapshot per tick. Continue with the background runner. Each year publishes atomically; source dates may differ across years. Age breakdowns are only available nationally and regionally.",
                )
              : schedule.key === "ptv-finland-import"
                ? tr(
                    "Resumable imports of services, organisations, service channels, connections and shared descriptions across Finland. Each tick saves up to ten pages. The previous directory remains available until publication. Run again to resume a transient failure.",
                  )
                : schedule.key === "ptv-helsinki-import"
                  ? tr(
                      "Imports Helsinki-scoped services with English descriptions. This pilot excludes national-only and region-only coverage. Fixture mode uses a three-service sample; live mode requires a server API key.",
                    )
                  : schedule.key === populationJob
                    ? tr("Checks the captured sample without publishing data.")
                    : tr(
                        "Imports the approved year-end indicators for this job across its configured areas. Fixture and live snapshots are kept separate; failed imports retain the last good snapshot.",
                      )}
          </p>
          <p>
            {tr("Next due (UTC):")}{" "}
            {schedule.enabled
              ? schedule.nextRunAt.toISOString()
              : tr("Disabled")}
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
      <h2>{tr("Recent runs")}</h2>
      <div
        className="table-scroll"
        role="region"
        aria-label={tr("Job run history")}
        tabIndex={0}
      >
        <table>
          <caption>{tr("Most recent jobs")}</caption>
          <thead>
            <tr>
              <th>{tr("Requested (UTC)")}</th>
              <th>{tr("Job / source")}</th>
              <th>{tr("Status")}</th>
              <th>{tr("Result")}</th>
            </tr>
          </thead>
          <tbody>
            {data.runs.map((run) => (
              <tr key={run.id}>
                <td>{run.createdAt.toISOString()}</td>
                <td>
                  {run.jobKey} / {tr(run.sourceMode)}
                </td>
                <td>{tr(run.status)}</td>
                <td>
                  {run.result
                    ? JSON.stringify(run.result)
                    : (run.errorCode ?? tr("Awaiting runner"))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2>{tr("Import checks")}</h2>
      <ul>
        {data.syncs.map((sync) => (
          <li key={sync.id}>
            {sync.startedAt.toISOString()} · {tr(sync.sourceMode)} ·{" "}
            {tr(sync.status)} {sync.errorCode ? " · " + sync.errorCode : ""}
          </li>
        ))}
      </ul>
      <h2>{tr("National PTV progress")}</h2>
      <ul>
        {data.nationalBuilds.map((b) => (
          <li key={b.id}>
            {b.catalogueKey} · {tr(b.status)} · {b._count.records}{" "}
            {tr("records saved ·")}{" "}
            {b.entityIndex === 5
              ? `${(b.syncState as SyncState).phase === "verify" ? tr("Final source verification") : tr("Catching up source changes")} · ${tr("Resource")} ${Math.min(5, ((b.syncState as SyncState).index ?? 0) + 1)}/5`
              : `${tr("Resource")} ${b.entityIndex + 1}/5 · ${tr("Next page")} ${b.nextPage}`}{" "}
            {b.expectedTotal !== null
              ? tr(" · resource total ") + b.expectedTotal
              : ""}{" "}
            · {b.errorCode ?? tr("No error")}
          </li>
        ))}
      </ul>
      <h2>{tr("PTV directory checks")}</h2>
      <p>
        <a className="text-link" href={`/${routeLocale}/services`}>
          {tr("Preview the service directory")}
        </a>{" "}
        {tr(
          ". Source: Suomi.fi PTV v12 (beta), CC0. Service descriptions are provided by their publishers.",
        )}
      </p>
      <ul>
        {data.directorySyncs.map((sync) => (
          <li key={sync.id}>
            {sync.startedAt.toISOString()} · {tr(sync.sourceMode)} ·{" "}
            {tr(sync.status)} {sync.errorCode}
          </li>
        ))}
      </ul>
      {data.catalogues.map((c) => (
        <p key={c.key}>
          {c.key}: {c.currentVersion?.recordCount ?? 0}{" "}
          {tr("services · Last checked:")}{" "}
          {c.lastCheckedAt?.toISOString() ?? tr("Never")} {tr("· Version:")}{" "}
          {c.currentVersionId ?? tr("None")}
        </p>
      ))}
      <h2>{tr("Origin snapshots")}</h2>
      <p>
        <a className="text-link" href={`/${routeLocale}/statistics/origins`}>
          {tr("Explore arrivals and countries of birth")}
        </a>{" "}
        {tr(
          ". Annual snapshots are listed independently; source revision dates can differ.",
        )}
      </p>
      <ul>
        {data.originDatasets.map((dataset) => (
          <li key={dataset.key}>
            {dataset.key} {tr("· Last checked:")}{" "}
            {dataset.lastCheckedAt?.toISOString() ?? tr("Never")}{" "}
            {tr("· Source updated:")}{" "}
            {dataset.currentVersion?.sourceUpdatedAt.toISOString() ??
              tr("Not published")}{" "}
            {tr("· Version:")} {dataset.currentVersion?.id ?? tr("None")}
          </li>
        ))}
      </ul>
      <h2>{tr("Published population snapshots")}</h2>
      <p>
        {tr("Source:")}{" "}
        <a
          className="text-link"
          href="https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11ra.px/"
        >
          {tr("Statistics Finland, population structure (11ra)")}
        </a>{" "}
        {tr(
          ". CC BY 4.0. Population on 31 December; regional classification: 1 January 2026.",
        )}
      </p>
      {data.datasets.map((dataset) => (
        <section key={dataset.key}>
          <h3>{dataset.key}</h3>
          <p>
            {tr("Last checked:")}{" "}
            {dataset.lastCheckedAt?.toISOString() ?? tr("Never")}{" "}
            {tr("· Version:")} {dataset.currentVersionId ?? tr("None")}
          </p>
          {dataset.currentVersion && (
            <>
              <p>
                {tr("Source updated:")}{" "}
                {dataset.currentVersion.sourceUpdatedAt.toISOString()}{" "}
                {tr("· Retrieved:")}{" "}
                {dataset.currentVersion.retrievedAt.toISOString()}
              </p>
              <table>
                <caption>
                  {tr("Published statistics (first 24 observations)")}
                </caption>
                <thead>
                  <tr>
                    <th>{tr("Area code")}</th>
                    <th>{tr("Year")}</th>
                    <th>{tr("Measure / language")}</th>
                    <th>{tr("Value")}</th>
                    <th>{tr("Status")}</th>
                  </tr>
                </thead>
                <tbody>
                  {dataset.currentVersion.observations.map((row) => (
                    <tr key={row.coordinate}>
                      <td>{row.areaCode}</td>
                      <td>{row.period}</td>
                      <td>
                        {tr(
                          [...ageIndicators, ...languageIndicators].find(
                            (i) => i.code === row.measureCode,
                          )?.label ?? "Population",
                        )}{" "}
                        ({isAgeMeasure(row.measureCode) ? "%" : tr("People")}) /{" "}
                        {row.languageCode}
                      </td>
                      <td>{row.value?.toString() ?? tr("Unavailable")}</td>
                      <td>{tr(row.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </section>
      ))}
      {!data.datasets.length && <p>{tr("No snapshot published yet.")}</p>}
    </section>
  );
}

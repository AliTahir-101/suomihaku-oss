import { verifyPtvRound3 } from "./ptv-round3";
import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import fixture from "../fixtures/ptv/national.json";
import { importNationalPtv } from "../../src/lib/ptv/national-import";
import { nationalKey, type Entity } from "../../src/lib/ptv/national-contract";
type Options = Parameters<typeof importNationalPtv>[1];
const envelope = (items: unknown[], page = 1) => ({
  page,
  pageSize: 100,
  totalItems: items.length,
  totalPages: Math.ceil(items.length / 100),
  items: items.slice((page - 1) * 100, page * 100),
});
export async function verifyNationalPtv(db: PrismaClient) {
  const drain = async (options: Options) => {
    for (let i = 0; i < 1500; i++) {
      const r = await importNationalPtv(db, options);
      if (!r.pending) return r;
    }
    throw Error("Test exceeded ticks");
  };
  const key = nationalKey("fixture");
  const first = await drain({ mode: "fixture" });
  assert.equal(first.published, true);
  await verifyPtvRound3(db);
  assert.equal((await drain({ mode: "fixture" })).buildId, first.buildId);
  let remigrations = 0;
  assert.equal(
    (
      await drain({
        mode: "fixture",
        read: async (e) => ({
          ...fixture[e],
          items: fixture[e].items.map((r) => ({
            ...r,
            migratedAt: String(++remigrations),
          })),
        }),
      })
    ).published,
    false,
  );
  // A one-time provider field addition during catch-up must settle even when
  // migratedAt keeps moving. Replaying those same fields must not republish.
  let fieldsAdded = false;
  const migratedItems = (e: Entity) =>
    fixture[e].items.map((item) => ({
      ...item,
      ...(fieldsAdded &&
      ["organization", "service-channel", "connection"].includes(e)
        ? {
            contactMethodPriority: ["PhoneNumber", "Email"],
            supportContactMethodPriority: ["Email", "PhoneNumber"],
            orderNumber: null,
            contactAddresses: {
              streetAddresses: [
                { municipalityCode: "091", streetName: { fi: "Testikatu" } },
              ],
            },
          }
        : {}),
      migratedAt: String(++remigrations),
    }));
  const remigration: Options = {
    mode: "fixture",
    read: async (e, page) => envelope(migratedItems(e), page),
    readChanges: async (e, kind, _since, page) => {
      fieldsAdded = true;
      return envelope(kind === "published" ? migratedItems(e) : [], page);
    },
  };
  const migrated = await drain(remigration);
  assert.equal(migrated.published, true);
  assert.equal((await drain(remigration)).buildId, migrated.buildId);
  // Restore the baseline for the independent moving-page scenarios below.
  await drain({ mode: "fixture" });
  const baseline = (await db.ptvCatalogue.findUniqueOrThrow({ where: { key } }))
    .currentBuildId;
  // Growing pages during the base scan are allowed. A transient failure resumes the checkpoint.
  const services: Array<{
    contentId: string;
    languageVersions: Record<string, Record<string, unknown> | undefined>;
    [key: string]: unknown;
  }> = Array.from({ length: 1100 }, (_, i) => ({
    ...fixture.service.items[0],
    contentId: "00000000-0000-4000-8000-" + String(i).padStart(12, "0"),
  }));
  const read = async (e: Entity, page: number) =>
    e === "service" ? envelope(services, page) : fixture[e];
  const pending = await importNationalPtv(db, { mode: "fixture", read });
  assert.equal(pending.pending, true);
  assert.equal(
    (await db.ptvCatalogue.findUniqueOrThrow({ where: { key } }))
      .currentBuildId,
    baseline,
  );
  const before = await db.ptvBuild.findUniqueOrThrow({
    where: { id: pending.buildId },
  });
  await assert.rejects(
    importNationalPtv(db, {
      mode: "fixture",
      read: async () => {
        throw Error("PTV_NETWORK");
      },
    }),
    /PTV_NETWORK/,
  );
  assert.equal(
    (await db.ptvBuild.findUniqueOrThrow({ where: { id: pending.buildId } }))
      .nextPage,
    before.nextPage,
  );
  services.push({
    ...services[0],
    contentId: "00000000-0000-4000-8000-999999999999",
  });
  const grown = await drain({ mode: "fixture", read });
  assert.equal(grown.published, true);
  assert.equal(
    await db.ptvEntity.count({
      where: { buildId: grown.buildId, entity: "service" },
    }),
    1101,
  );
  // Equal-count replacement and changed content arrive via a paginated published feed.
  let changed = false;
  let eventTime = new Date();
  const retired = services[0].contentId;
  const replacement = {
    ...services[0],
    contentId: "00000000-0000-4000-8000-888888888888",
  };
  const changedRead = async (e: Entity, page: number) => read(e, page);
  const changes: NonNullable<Options["readChanges"]> = async (
    e,
    kind,
    since,
    page,
  ) => {
    if (e !== "service") return envelope([], page);
    if (!changed) {
      changed = true;
      eventTime = new Date();
      services[0] = replacement;
      services[1] = {
        ...services[1],
        languageVersions: {
          ...services[1].languageVersions,
          en: { ...services[1].languageVersions.en, name: "Updated service" },
        },
      };
    }
    return envelope(
      since <= eventTime
        ? kind === "archived"
          ? [{ contentId: retired }]
          : services.slice(0, 105)
        : [],
      page,
    );
  };
  const updated = await drain({
    mode: "fixture",
    read: changedRead,
    readChanges: changes,
  });
  assert.equal(
    await db.ptvEntity.count({
      where: {
        buildId: updated.buildId,
        entity: "service",
        contentId: retired,
      },
    }),
    0,
  );
  assert.equal(
    (
      await db.ptvEntity.findUniqueOrThrow({
        where: {
          buildId_entity_contentId: {
            buildId: updated.buildId,
            entity: "service",
            contentId: services[1].contentId,
          },
        },
      })
    ).name,
    "Updated service",
  );
  // Large delta feeds span leases. Overlap forces a fresh inbox scan; a
  // transient error preserves the exact page checkpoint and public snapshot.
  let largePass = 0;
  let interrupted = false;
  let largeBuild = "";
  const largeChanges: NonNullable<Options["readChanges"]> = async (
    e,
    kind,
    _since,
    page,
  ) => {
    if (e !== "service" || kind !== "published") return envelope([], page);
    if (page === 1) largePass++;
    if (largePass === 1 && page === 2)
      return envelope(services.slice(0, 1050), page);
    if (largePass === 2 && page === 2)
      return { ...envelope(services, page), items: services.slice(0, 100) };
    if (largePass === 3 && page === 9 && !interrupted) {
      interrupted = true;
      throw Error("PTV_NETWORK");
    }
    return envelope(services, page);
  };
  for (let tick = 0; tick < 250 && !interrupted; tick++) {
    try {
      largeBuild = (
        await importNationalPtv(db, {
          mode: "fixture",
          read,
          readChanges: largeChanges,
        })
      ).buildId;
    } catch (error) {
      assert.match(String(error), /PTV_NETWORK/);
    }
  }
  assert.ok(interrupted);
  const saved = await db.ptvBuild.findUniqueOrThrow({
    where: { id: largeBuild },
  });
  assert.equal(saved.status, "staging");
  assert.equal((saved.syncState as { delta: { page: number } }).delta.page, 9);
  assert.equal(
    (await db.ptvCatalogue.findUniqueOrThrow({ where: { key } }))
      .currentBuildId,
    updated.buildId,
  );
  const resumed = await drain({
    mode: "fixture",
    read,
    readChanges: largeChanges,
  });
  assert.equal(
    resumed.buildId,
    updated.buildId,
    "idempotent replay does not replace identical publication",
  );
  assert.equal(
    await db.ptvChange.count({ where: { buildId: largeBuild } }),
    0,
    "unchanged build cleanup cascades to temporary inbox",
  );
  // Overlapping base pages recover through a fresh resource-only sweep.
  let pass = 0;
  const overlapRead = async (e: Entity, page: number) => {
    if (e === "service" && page === 1) pass++;
    return e === "service" && page === 2 && pass === 1
      ? { ...(await read(e, page)), items: services.slice(0, 100) }
      : read(e, page);
  };
  assert.equal(
    (await drain({ mode: "fixture", read: overlapRead })).buildId,
    updated.buildId,
  );
  // Different omitted pages on successive scans require a union when no archive occurred.
  let secondPages = 0;
  const shiftingRead = async (e: Entity, p: number) => {
    if (e === "service" && p === 2) secondPages++;
    return e === "service" &&
      ((p === 2 && secondPages === 1) || (p === 3 && secondPages > 1))
      ? { ...(await read(e, p)), items: services.slice(0, 100) }
      : read(e, p);
  };
  assert.equal(
    (await drain({ mode: "fixture", read: shiftingRead })).buildId,
    updated.buildId,
  );
  // A v12 archive pair deletes only that relationship; republishing wins.
  const retiredConnection = fixture.connection.items[0];
  const retiredPair =
    retiredConnection.serviceContentId +
    "/" +
    retiredConnection.serviceChannelContentId;
  let archived = false;
  let republished = false;
  const connectionRead = async (e: Entity, page: number) =>
    e === "connection"
      ? envelope(
          fixture.connection.items.filter(
            (_, i) => !archived || republished || i !== 0,
          ),
          page,
        )
      : read(e, page);
  const pairChanges: NonNullable<Options["readChanges"]> = async (
    e,
    kind,
    _since,
    page,
  ) => {
    if (e !== "connection") return envelope([], page);
    archived = true;
    return envelope(
      kind === "archived"
        ? [
            {
              serviceContentId: retiredConnection.serviceContentId,
              serviceChannelContentId:
                retiredConnection.serviceChannelContentId,
            },
          ]
        : republished
          ? [retiredConnection]
          : [],
      page,
    );
  };
  const removedConnection = await drain({
    mode: "fixture",
    read: connectionRead,
    readChanges: pairChanges,
  });
  assert.equal(
    await db.ptvEntity.count({
      where: {
        buildId: removedConnection.buildId,
        entity: "connection",
        contentId: retiredPair,
      },
    }),
    0,
  );
  assert.equal(
    await db.ptvEntity.count({
      where: {
        buildId: removedConnection.buildId,
        entity: "connection",
      },
    }),
    fixture.connection.items.length - 1,
  );
  republished = true;
  const restoredConnection = await drain({
    mode: "fixture",
    read: connectionRead,
    readChanges: pairChanges,
  });
  assert.equal(
    await db.ptvEntity.count({
      where: {
        buildId: restoredConnection.buildId,
        entity: "connection",
        contentId: retiredPair,
      },
    }),
    1,
  );
  // Repeated omissions are bounded and never replace the existing publication.
  const last = (await db.ptvCatalogue.findUniqueOrThrow({ where: { key } }))
    .currentBuildId;
  await assert.rejects(
    drain({
      mode: "fixture",
      read: async (e, p) =>
        e === "service" && p === 2
          ? { ...(await read(e, p)), items: services.slice(0, 100) }
          : read(e, p),
    }),
    /PTV_RECONCILIATION_EXHAUSTED/,
  );
  assert.equal(
    (await db.ptvCatalogue.findUniqueOrThrow({ where: { key } }))
      .currentBuildId,
    last,
  );
  await assert.rejects(drain({ mode: "fixture" }), /PTV_REMOVAL_REVIEW/);
  // A late-visible update has a publication timestamp before capture start.
  const delayed = {
    ...services[500],
    languageVersions: { en: { name: "Late visible update" } },
  };
  const oldEvent = new Date(Date.now() - 90 * 60000);
  let reads = 0;
  const lateResult = await drain({
    mode: "fixture",
    read,
    readChanges: async (e, kind, since, page) => {
      if (e === "service" && kind === "published") reads++;
      return envelope(
        e === "service" &&
          kind === "published" &&
          reads >= 2 &&
          since <= oldEvent
          ? [delayed]
          : [],
        page,
      );
    },
  });
  assert.equal(
    (
      await db.ptvEntity.findUniqueOrThrow({
        where: {
          buildId_entity_contentId: {
            buildId: lateResult.buildId,
            entity: "service",
            contentId: delayed.contentId,
          },
        },
      })
    ).name,
    "Late visible update",
  );
  // Replaying identical nonempty windows must converge, while genuinely moving
  // payloads must not loop forever or publish an unverified build.
  const stable = (await db.ptvCatalogue.findUniqueOrThrow({ where: { key } }))
    .currentBuildId;
  let revision = 0;
  await assert.rejects(
    drain({
      mode: "fixture",
      read,
      readChanges: async (e, kind, _since, page) =>
        envelope(
          e === "service" && kind === "published"
            ? [
                {
                  ...services[500],
                  languageVersions: { en: { name: "Revision " + ++revision } },
                },
              ]
            : [],
          page,
        ),
    }),
    /PTV_RECONCILIATION_EXHAUSTED/,
  );
  assert.equal(
    (await db.ptvCatalogue.findUniqueOrThrow({ where: { key } }))
      .currentBuildId,
    stable,
  );
  // Malformed archives cannot silently delete records.
  await assert.rejects(
    drain({
      mode: "fixture",
      read,
      readChanges: async (_e, kind, _s, p) =>
        envelope(kind === "archived" ? [{}] : [], p),
    }),
    /PTV_ID/,
  );
  assert.equal(
    (await db.ptvCatalogue.findUniqueOrThrow({ where: { key } }))
      .currentBuildId,
    stable,
  );
  await assert.rejects(
    importNationalPtv(db, {
      mode: "live",
      job: { id: "missing", claim: "missing" },
      read: async (e) => fixture[e],
    }),
    /PTV_JOB_LEASE_LOST/,
  );
  assert.equal(
    (
      await db.ptvCatalogue.findUnique({
        where: { key: nationalKey("live") },
      })
    )?.currentBuildId ?? null,
    null,
  );
  console.log(
    "PASS national PTV moving totals, paginated update/archive catch-up, same-count replacement, resumable checkpoints, overlap recovery, connection pair removal/republication, bounded failure and fencing",
  );
}

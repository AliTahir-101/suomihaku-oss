import publicAudit from "./public-data-audit.json";
import { createHash } from "node:crypto";
import dictionary from "./data-dictionary.json";
import { allowed } from "./data-context";
import { brainCatalogue } from "./catalogue";
export type SchemaModel = {
  name: string;
  dbName?: string | null;
  fields: readonly {
    name: string;
    type: string;
    kind: string;
    isList: boolean;
    isRequired: boolean;
    dbName?: string | null;
    relationFromFields?: readonly string[];
    relationToFields?: readonly string[];
  }[];
};
export type CatalogueEntry = {
  id: string;
  table: string;
  column: string | null;
  description: string;
  type: string;
  access: string;
  source: string | null;
  tool: string | null;
  eligible: boolean;
  readView?: string | null;
  fingerprint: string;
};
export type CatalogueSnapshot = { version: 1; entries: CatalogueEntry[] };
export function describeSchema(
  models: readonly SchemaModel[],
): CatalogueEntry[] {
  const tables = dictionary.tables as Record<
    string,
    {
      description: string;
      access: string;
      columns: Record<string, { type: string; description: string }>;
    }
  >;
  const entries: CatalogueEntry[] = [];
  for (const model of models) {
    const definition = tables[model.name];
    const binding = Object.entries(allowed).find(([, tables]) =>
      Object.hasOwn(tables, model.name),
    );
    const tool = binding?.[0] as keyof typeof brainCatalogue.tools | undefined;
    const source = tool ? brainCatalogue.tools[tool].source : null;
    const fields = Object.entries(binding?.[1] ?? {}).find(
      ([name]) => name === model.name,
    )?.[1] as readonly string[] | undefined;
    const add = (
      column: string | null,
      type: string,
      description: string,
      eligible: boolean,
    ) => {
      const entry = {
        id: `schema:public:${model.dbName ?? model.name}:${column ?? "@table"}`,
        table: model.name,
        column,
        type,
        description,
        access: definition?.access ?? "unreviewed",
        source,
        tool: tool ?? null,
        eligible,
        readView: (() => {
          const reviewed = (
            publicAudit.tables as Record<
              string,
              { view: string | null; columns: Record<string, string> }
            >
          )[model.name];
          return reviewed &&
            (column === null ||
              reviewed.columns[column] === "view" ||
              reviewed.columns[column] === "projected-public-content")
            ? reviewed.view
            : null;
        })(),
      };
      entries.push({
        ...entry,
        fingerprint: createHash("sha256")
          .update(JSON.stringify(entry))
          .digest("hex"),
      });
    };
    add(
      null,
      "table",
      definition?.description ?? "New table: description requires review.",
      !!tool && definition?.access === "public",
    );
    for (const field of model.fields) {
      const type =
        field.type + (field.isList ? "[]" : field.isRequired ? "" : "?");
      const description = definition?.columns[field.name];
      add(
        field.dbName ?? field.name,
        JSON.stringify({
          type,
          kind: field.kind,
          from: field.relationFromFields ?? [],
          to: field.relationToFields ?? [],
        }),
        description?.description ?? "New column: description requires review.",
        !!tool &&
          definition?.access === "public" &&
          fields?.includes(field.name) === true &&
          description?.type === type &&
          field.kind !== "object",
      );
    }
  }
  if (
    entries.length > 2000 ||
    new Set(entries.map((e) => e.id)).size !== entries.length
  )
    throw Error("CATALOGUE_INVALID");
  return entries.sort((a, b) => a.id.localeCompare(b.id));
}
export function refreshCatalogue(
  previous: CatalogueSnapshot | null,
  current: CatalogueEntry[],
  mode: "refresh" | "rebuild",
) {
  const old = new Map((previous?.entries ?? []).map((e) => [e.id, e]));
  const added = current.filter((e) => !old.has(e.id)).length;
  const changed = current.filter(
    (e) => old.has(e.id) && old.get(e.id)!.fingerprint !== e.fingerprint,
  ).length;
  const removed = (previous?.entries ?? []).filter(
    (e) => !current.some((c) => c.id === e.id),
  ).length;
  // Reconstruct from authoritative metadata, never append. Unchanged entries retain identity.
  const entries = current.map((e) =>
    mode === "refresh" && old.get(e.id)?.fingerprint === e.fingerprint
      ? old.get(e.id)!
      : e,
  );
  return {
    snapshot: { version: 1 as const, entries },
    changes: {
      added,
      changed,
      removed,
      unchanged: current.length - added - changed,
    },
  };
}

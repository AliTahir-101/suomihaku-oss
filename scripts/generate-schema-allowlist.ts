import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";

const outputPath = "src/lib/generated/schema-allowlist.ts";

interface ParsedModel {
  name: string;
  dbName?: string;
  fields: Array<{
    name: string;
    dbName?: string;
    isUnique: boolean;
    relationFromFields?: string[];
  }>;
  uniqueIndexes: Array<{ name?: string; fields: string[] }>;
}

function parseSchema(schema: string): ParsedModel[] {
  const models: ParsedModel[] = [];
  const modelMatches = [...schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)];

  for (const [, modelName, body] of modelMatches) {
    const model: ParsedModel = {
      name: modelName,
      fields: [],
      uniqueIndexes: [],
    };

    const mapMatch = body.match(/@@map\(["'](\w+)["']\)/);
    if (mapMatch) model.dbName = mapMatch[1];

    for (const line of body.split("\n")) {
      const fieldMatch = line.match(/^\s*(\w+)\s+\w+/);
      if (!fieldMatch) continue;
      const fieldName = fieldMatch[1];
      if (fieldName.startsWith("@@") || fieldName === "model") continue;

      const field: ParsedModel["fields"][number] = {
        name: fieldName,
        isUnique: false,
      };

      const dbNameMatch = line.match(/@map\(["'](\w+)["']\)/);
      if (dbNameMatch) field.dbName = dbNameMatch[1];

      if (line.includes("@unique") || line.includes("@id")) {
        field.isUnique = true;
      }

      const relationMatch = line.match(/@relation\([^)]*fields:\s*\[([^\]]+)\]/);
      if (relationMatch) {
        field.relationFromFields = relationMatch[1]
          .split(",")
          .map((f) => f.trim());
      }

      model.fields.push(field);
    }

    const uniqueMatches = [
      ...body.matchAll(/@@unique\(\[([^\]]+)\](?:,\s*map:\s*["']([^"']+)["'])?\)/g),
    ];
    for (const [, fields, mapName] of uniqueMatches) {
      model.uniqueIndexes.push({
        name: mapName,
        fields: fields.split(",").map((f) => f.trim()),
      });
    }

    const idMatch = body.match(/@@id\(\[([^\]]+)\]\)/);
    if (idMatch) {
      model.uniqueIndexes.push({
        fields: idMatch[1].split(",").map((f) => f.trim()),
      });
    }

    models.push(model);
  }

  return models;
}

function generateAllowlist(models: ParsedModel[]): {
  tables: Set<string>;
  columns: Set<string>;
  constraints: Set<string>;
} {
  const tables = new Set<string>();
  const columns = new Set<string>();
  const constraints = new Set<string>();

  for (const model of models) {
    const tableName = model.dbName ?? model.name;
    tables.add(tableName);
    tables.add(model.name);

    constraints.add(`${tableName}_pkey`.slice(0, 63));

    for (const field of model.fields) {
      const columnName = field.dbName ?? field.name;
      columns.add(columnName);
      columns.add(field.name);

      if (field.isUnique && !field.relationFromFields?.length) {
        constraints.add(`${tableName}_${columnName}_key`.slice(0, 63));
      }

      if (field.relationFromFields?.length) {
        const fkColumns = field.relationFromFields
          .map((f) => {
            const relField = model.fields.find((mf) => mf.name === f);
            return relField?.dbName ?? f;
          })
          .join("_");
        constraints.add(`${tableName}_${fkColumns}_fkey`.slice(0, 63));
      }
    }

    for (const index of model.uniqueIndexes) {
      const indexColumns = index.fields
        .map((f) => {
          const field = model.fields.find((mf) => mf.name === f);
          return field?.dbName ?? f;
        })
        .join("_");
      const constraintName =
        index.name ?? `${tableName}_${indexColumns}_key`;
      constraints.add(constraintName.slice(0, 63));
    }
  }

  return { tables, columns, constraints };
}

function generateModule(allowlist: {
  tables: Set<string>;
  columns: Set<string>;
  constraints: Set<string>;
}): string {
  const sortedTables = [...allowlist.tables].sort();
  const sortedColumns = [...allowlist.columns].sort();
  const sortedConstraints = [...allowlist.constraints].sort();

  return `// GENERATED FILE - DO NOT EDIT MANUALLY
// Regenerate with: npx tsx scripts/generate-schema-allowlist.ts
// This file provides edge-runtime-safe schema identifiers for refresh-diagnostics.ts

export const schemaTables = new Set([
${sortedTables.map((t) => `  ${JSON.stringify(t)},`).join("\n")}
]);

export const schemaColumns = new Set([
${sortedColumns.map((c) => `  ${JSON.stringify(c)},`).join("\n")}
]);

export const schemaConstraints = new Set([
${sortedConstraints.map((c) => `  ${JSON.stringify(c)},`).join("\n")}
]);
`;
}

export async function generateSchemaAllowlist(): Promise<string> {
  const schema = await readFile("prisma/schema.prisma", "utf8");
  const models = parseSchema(schema);
  const allowlist = generateAllowlist(models);
  return generateModule(allowlist);
}

if (process.argv[1]?.endsWith("generate-schema-allowlist.ts")) {
  const content = await generateSchemaAllowlist();
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, content);
  console.log(`Generated ${outputPath}`);
}

import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

void test("request code cannot reintroduce nested observation collections", () => {
  const root = fileURLToPath(new URL("../../src/", import.meta.url));
  const failures: string[] = [];
  const propertyName = (node: ts.PropertyName) =>
    ts.isIdentifier(node) || ts.isStringLiteral(node) ? node.text : "";
  const walk = (directory: string) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) {
        walk(path);
        continue;
      }
      if (!/\.tsx?$/.test(entry.name)) continue;
      const name = relative(root, path).replaceAll("\\", "/");
      // Background revision comparison is separate from request-facing reads.
      if (name === "lib/statistics/import.ts") continue;
      const source = ts.createSourceFile(
        path,
        readFileSync(path, "utf8"),
        ts.ScriptTarget.Latest,
        true,
      );
      const visit = (node: ts.Node) => {
        if (
          ts.isPropertyAssignment(node) &&
          propertyName(node.name) === "observations"
        ) {
          const owner = node.parent.parent;
          if (
            ts.isPropertyAssignment(owner) &&
            ["include", "select"].includes(propertyName(owner.name))
          ) {
            failures.push(
              name +
                ":" +
                (source.getLineAndCharacterOfPosition(node.getStart()).line +
                  1),
            );
          }
        }
        ts.forEachChild(node, visit);
      };
      visit(source);
    }
  };
  walk(root);
  assert.deepEqual(
    failures,
    [],
    "Use a root SQL-limited observation reader. Nested collection limits can run after transfer.",
  );
});

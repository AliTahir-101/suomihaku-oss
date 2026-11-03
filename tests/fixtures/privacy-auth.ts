import { build } from "esbuild";
import { createRequire } from "node:module";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { register } from "tsx/esm/api";

export async function privacyAuthFixture() {
  const root = process.cwd();
  await mkdir(path.join(root, "artifacts"), { recursive: true });
  const outfile = path.join(
    root,
    "artifacts",
    `privacy-auth-${process.pid}.cjs`,
  );
  await build({
    absWorkingDir: root,
    entryPoints: [path.join(root, "tests/fixtures/privacy-auth-entry.ts")],
    tsconfigRaw: {},
    outfile,
    bundle: true,
    platform: "node",
    format: "cjs",
    packages: "external",
    plugins: [
      {
        name: "privacy-fixture-boundaries",
        setup(b) {
          b.onResolve({ filter: /.*/ }, (args) => {
            if (args.path === "server-only")
              return { path: "empty", namespace: "fixture" };
            if (/^(?:@\/lib\/db|\.\/db)$/.test(args.path))
              return {
                path: path.join(root, "tests/fixtures/privacy-auth-db.ts"),
                namespace: "fixture",
              };
            if (args.kind === "entry-point")
              return { path: args.path, namespace: "fixture" };
            if (args.path.startsWith("@/"))
              return {
                path: path.join(root, "src", args.path.slice(2) + ".ts"),
                namespace: "fixture",
              };
            if (args.path.startsWith("."))
              return {
                path: path.resolve(
                  path.dirname(args.importer),
                  args.path + ".ts",
                ),
                namespace: "fixture",
              };
            return { path: args.path, external: true };
          });
          b.onLoad({ filter: /.*/, namespace: "fixture" }, async (args) => ({
            contents:
              args.path === "empty" ? "" : await readFile(args.path, "utf8"),
            loader: "ts",
          }));
        },
      },
    ],
  });
  // Auth.js uses Next's extensionless ESM imports. Match the unit runner's resolver.
  const unregister = register();
  try {
    return createRequire(import.meta.url)(
      outfile,
    ) as typeof import("./privacy-auth-entry");
  } finally {
    await unregister();
  }
}

export const privacyAuthEnvironment = {
  APP_ENV: "local",
  SOURCE_MODE: "fixture",
  AI_MODE: "fake",
  MAIL_MODE: "capture",
  AUTH_SECRET: "privacy-fixture-only-secret-never-used-in-production",
  ADMIN_EMAILS: "privacy@example.test",
  DATABASE_URL: "postgresql://fixture:fixture@127.0.0.1:1/suomihaku_local",
};

import { loadLocalDatabase } from "./local-env";
import { prepareBrain } from "./brain-preparation";
const source = loadLocalDatabase();
const args = process.argv.slice(2);
if (
  args.some((a) => !/^--(run|archive|mode|max-units)=.+$/.test(a)) ||
  new Set(args.map((a) => a.split("=")[0])).size !== args.length
)
  throw Error(
    "USAGE_--run=name_--archive=full-directory_[--mode=reuse|reembed]_ [--max-units=1..250]",
  );
const value = (name: string) =>
  args.find((a) => a.startsWith("--" + name + "="))?.slice(name.length + 3);
const mode = value("mode") ?? "reuse";
if (!value("run") || !value("archive") || !["reuse", "reembed"].includes(mode))
  throw Error("PREPARATION_ARGUMENTS");
console.log(
  JSON.stringify(
    await prepareBrain({
      run: value("run")!,
      archive: value("archive")!,
      sourceUrl: source.connectionString,
      mode: mode as "reuse" | "reembed",
      maxUnits: Number(value("max-units") ?? 250),
    }),
    null,
    2,
  ),
);

import { checkPublicAudit } from "../src/lib/brain/public-audit";
import { readFile } from "node:fs/promises";
import dictionary from "../src/lib/brain/data-dictionary.json";
import { checkDictionary } from "../src/lib/brain/catalogue-check";
const result = checkDictionary(
  await readFile("prisma/schema.prisma", "utf8"),
  dictionary,
);
console.log("Brain schema descriptions verified:", result);

console.log("Public data access audit verified:", checkPublicAudit());

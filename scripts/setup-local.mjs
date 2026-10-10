import { copyFile, access } from "node:fs/promises";
import { constants } from "node:fs";
try {
  await access(".env.local");
  console.log(".env.local already exists; left unchanged.");
} catch {
  await copyFile(".env.example", ".env.local", constants.COPYFILE_EXCL);
  console.log("Created .env.local with local-only settings.");
}
console.log(
  "Next: docker compose up -d --wait db; npm run db:generate; npm run db:migrate:local; npm run dev",
);

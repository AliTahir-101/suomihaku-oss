import { copyFile, access, readFile, appendFile } from "node:fs/promises";
import { constants } from "node:fs";
import { randomBytes } from "node:crypto";
try {
  await access(".env.local");
} catch {
  await copyFile(".env.example", ".env.local", constants.COPYFILE_EXCL);
}
const text = await readFile(".env.local", "utf8");
const defaults = {
  AUTH_SECRET: randomBytes(32).toString("hex"),
  MAIL_MODE: "capture",
  ADMIN_EMAILS: "admin@example.test,admin-worker@example.test",
  EMAIL_SENDER_EMAIL: "noreply@suomihaku.fi",
};
for (const [key, value] of Object.entries(defaults)) {
  if (!new RegExp("^" + key + "=", "m").test(text))
    await appendFile(".env.local", "\n" + key + "=" + value + "\n");
}
console.log(
  "Local configuration ready; existing settings preserved. Secrets are not displayed.",
);

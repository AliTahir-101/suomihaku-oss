import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
Object.assign(process.env, parseEnv(readFileSync(".env.local", "utf8")));
const { planOfficialWeb } = await import("../src/lib/brain/web-planner");
console.log(
  await planOfficialWeb(
    [
      {
        role: "user",
        content:
          "do i need to subscribe for yel if my annual salary is 10k euros?",
      },
    ],
    AbortSignal.timeout(20000),
    true,
  ),
);

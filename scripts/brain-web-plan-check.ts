import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
Object.assign(process.env, parseEnv(readFileSync(".env.local", "utf8")));
async function main() {
  const { structuredChat } = await import("../src/lib/brain/chat-provider");
  const { webPlanPrompt, webPlanSchema, planMessages } =
    await import("../src/lib/brain/web-plan");
  console.log(
    await structuredChat(
      webPlanPrompt,
      planMessages([
        { role: "user", content: "How can I get a tax card?" },
        {
          role: "user",
          content:
            "Mikä on Tampereen väkiluku ja miten rekisteröin osoitteeni DVV:lle?",
        },
      ]),
      webPlanSchema,
      AbortSignal.timeout(30000),
      true,
    ),
  );
}
void main();

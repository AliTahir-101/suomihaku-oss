import { loadLocalDatabase } from "./local-env";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { createHmac } from "node:crypto";
const target = loadLocalDatabase();
if (process.env.MAIL_MODE !== "capture") throw Error("Capture mode required");
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: target.connectionString }),
});
try {
  const digest = (s: string) =>
    createHmac("sha256", process.env.AUTH_SECRET!).update(s).digest("hex");
  const result = await db.rateBucket.deleteMany({
    where: {
      key: {
        in: [
          "email:" + digest("admin@example.test"),
          "client:" + digest("local"),
        ],
      },
    },
  });
  console.log({ localTestBucketsCleared: result.count });
} finally {
  await db.$disconnect();
}

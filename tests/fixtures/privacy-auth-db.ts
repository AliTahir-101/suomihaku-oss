// Test-only replacement for withDatabase. Never imported by product code.
export const captured: Array<{
  recipient: string;
  subject: string;
  link: string;
}> = [];
const db = {
  user: { findUnique: async () => null },
  verificationToken: { create: async ({ data }: { data: unknown }) => data },
  capturedEmail: {
    deleteMany: async () => ({ count: 0 }),
    create: async ({ data }: { data: (typeof captured)[number] }) => {
      captured.push(data);
      return data;
    },
  },
  $transaction: async (run: (tx: object) => unknown) =>
    run({ $queryRaw: async () => [{ count: 1 }] }),
};
export async function withDatabase<T>(
  run: (database: typeof db) => Promise<T>,
) {
  return run(db);
}

import { loadLocalDatabase } from "./local-env";
loadLocalDatabase();
const { catalogueState } = await import("../src/lib/brain/catalogue-store");
const result = await catalogueState("refresh");
console.log({ saved: result.saved, entries: result.entries.length, changes: result.changes });

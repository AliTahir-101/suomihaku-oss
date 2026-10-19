import { loadLocalDatabase } from "./local-env";
import { searchAdminState } from "../src/lib/brain/chat-settings";
loadLocalDatabase();
const state = await searchAdminState();
console.log({ live: state.settings.live, localBudget: state.localBudget, priorCalls: state.usage });

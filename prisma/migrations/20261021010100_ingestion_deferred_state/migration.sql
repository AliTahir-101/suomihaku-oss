ALTER TABLE "BrainIngestNode" DROP CONSTRAINT "BrainIngestNode_state_check";
ALTER TABLE "BrainIngestNode" ADD CONSTRAINT "BrainIngestNode_state_check" CHECK ("state" IN ('queued','leased','ready','retry','blocked','deferred'));

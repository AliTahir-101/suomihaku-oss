-- Preliminary road values remain labelled; never relabel them as final observations.
BEGIN;
ALTER TABLE "StatisticObservation" DROP CONSTRAINT "StatisticObservation_value_check";
ALTER TABLE "StatisticObservation" ADD CONSTRAINT "StatisticObservation_value_check" CHECK (
 ("status" IN ('missing','suppressed') AND "value" IS NULL)
 OR ("status"='observed' AND "value" IS NOT NULL AND "value">=0)
 OR ("status"='preliminary' AND "measureCode" IN ('road-accidents','road-injured','road-deaths') AND "value" IS NOT NULL AND "value">=0)
);
COMMIT;

ALTER TABLE "StatisticObservation" DROP CONSTRAINT "StatisticObservation_value_check";
ALTER TABLE "StatisticObservation" ADD CONSTRAINT "StatisticObservation_value_check" CHECK (("status"='missing' AND "value" IS NULL) OR ("status"='observed' AND "value" IS NOT NULL AND "value">=0));
ALTER TABLE "StatisticVersion" ADD CONSTRAINT "StatisticVersion_mode_check" CHECK ("sourceMode" IN ('fixture','live'));

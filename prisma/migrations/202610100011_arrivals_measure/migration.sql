ALTER TABLE "StatisticObservation" DROP CONSTRAINT "StatisticObservation_measure_value_check";
ALTER TABLE "StatisticObservation" ADD CONSTRAINT "StatisticObservation_measure_value_check" CHECK (
 ("measureCode" IN ('vaesto_alle15_p','vaesto_15_64_p','vaesto_yli64_p') AND ("value" IS NULL OR "value" BETWEEN 0 AND 100))
 OR ("measureCode" IN ('muutl-vm41','vaerak-vaesto','vaesto_kieli_fi','vaesto_kieli_sv','vaesto_kieli_se','vaesto_kieli_ulk') AND ("value" IS NULL OR "value" = TRUNC("value")))
);

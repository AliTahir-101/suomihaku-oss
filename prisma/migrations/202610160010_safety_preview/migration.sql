-- Local preview: no schedules or production activation. Preserve all existing measure rules.
BEGIN;
ALTER TABLE "StatisticObservation" DROP CONSTRAINT "StatisticObservation_measure_value_check";
ALTER TABLE "StatisticObservation" ADD CONSTRAINT "StatisticObservation_measure_value_check" CHECK (
 ("measureCode" IN ('vaesto_alle15_p','vaesto_15_64_p','vaesto_yli64_p') AND ("value" IS NULL OR "value" BETWEEN 0 AND 100))
 OR ("measureCode" IN ('muutl-vm41','vaerak-vaesto','vaesto_kieli_fi','vaesto_kieli_sv','vaesto_kieli_se','vaesto_kieli_ulk') AND ("value" IS NULL OR "value" = TRUNC("value")))
 OR ("measureCode" IN ('tyokay-tyollisyysaste','tyokay-tyottomyysaste') AND ("value" IS NULL OR "value" BETWEEN 0 AND 100))
 OR ("measureCode" ~ '^(asvu_keskineliovuokra(_u)?|asvu_q1|asvu_mediaani|asvu_q3):rooms-[123]$' AND ("value" IS NULL OR "value">=0))
 OR ("measureCode" ~ '^(asvu_keskineliovuokra(_u)?_lkm|asvu_jakauma_lkm):rooms-[123]$' AND ("value" IS NULL OR "value"=TRUNC("value")))
 OR ("measureCode" IN ('crime-theft','crime-robbery','crime-assault','crime-damage') AND ("value" IS NULL OR ("value" BETWEEN 0 AND 1000000000 AND "value"=ROUND("value",2))))
 OR ("measureCode" IN ('crime-theft-count','crime-robbery-count','crime-assault-count','crime-damage-count','road-accidents','road-injured','road-deaths') AND ("value" IS NULL OR ("value" BETWEEN 0 AND 1000000000 AND "value"=TRUNC("value"))))
);


COMMIT;

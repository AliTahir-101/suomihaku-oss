-- Widen without rounding or estimating existing values. Keep existing values exact.
ALTER TABLE "StatisticObservation" ALTER COLUMN "value" TYPE DECIMAL(38,12);

BEGIN;

CREATE TABLE "MinMaxThresholdAdjustment" (
    "id" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "averageMonthlyDemand" DECIMAL(12,2) NOT NULL,
    "previousMinStock" INTEGER NOT NULL,
    "previousMaxStock" INTEGER NOT NULL,
    "minStock" INTEGER NOT NULL,
    "maxStock" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MinMaxThresholdAdjustment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MinMaxThresholdAdjustment_variantId_period_key"
ON "MinMaxThresholdAdjustment"("variantId", "period");

CREATE INDEX "MinMaxThresholdAdjustment_period_idx"
ON "MinMaxThresholdAdjustment"("period");

ALTER TABLE "MinMaxThresholdAdjustment"
ADD CONSTRAINT "MinMaxThresholdAdjustment_variantId_fkey"
FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;

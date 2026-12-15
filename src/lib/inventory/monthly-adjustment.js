import "server-only";
import { getPrismaClient } from "../db";
import {
  calculateMonthlyThresholds,
  getMonthlyAdjustmentWindow,
  syncReorderAlert,
} from "./min-max.mjs";

export async function adjustMonthlyMinMax({
  now = new Date(),
  prisma = getPrismaClient(),
  includeCurrentMonth = false,
} = {}) {
  const window = getMonthlyAdjustmentWindow(now, { includeCurrentMonth });
  const adjustmentPeriod = includeCurrentMonth ? `${window.period}-manual` : window.period;
  const variants = await prisma.productVariant.findMany({
    where: { status: "ACTIVE" },
    select: {
      id: true,
      quantity: true,
      minStock: true,
      maxStock: true,
    },
  });

  if (variants.length === 0) {
    return {
      period: window.period,
      adjusted: 0,
      recorded: 0,
      skippedNoDemand: 0,
      alreadyAdjusted: 0,
    };
  }

  const result = await prisma.$transaction(async (transaction) => {
    await transaction.$executeRaw`
      SELECT pg_advisory_xact_lock(hashtext(${`monthly-min-max:${window.period}`}))
    `;

    const existingAdjustments = await transaction.minMaxThresholdAdjustment.findMany({
      where: {
        period: adjustmentPeriod,
        variantId: { in: variants.map(({ id }) => id) },
      },
      select: { variantId: true },
    });
    const alreadyAdjustedIds = new Set(existingAdjustments.map(({ variantId }) => variantId));
    const candidates = includeCurrentMonth
      ? variants
      : variants.filter(({ id }) => !alreadyAdjustedIds.has(id));

    if (candidates.length === 0) {
      return {
        adjusted: 0,
        recorded: 0,
        skippedNoDemand: 0,
        alreadyAdjusted: alreadyAdjustedIds.size,
      };
    }

    const demandRows = await transaction.saleItem.groupBy({
      by: ["variantId"],
      where: {
        variantId: { in: candidates.map(({ id }) => id) },
        createdAt: { gte: window.start, lt: window.end },
      },
      _sum: { quantity: true },
    });
    const demandByVariant = new Map(
      demandRows
        .filter(({ variantId }) => variantId)
        .map(({ variantId, _sum }) => [variantId, _sum.quantity ?? 0]),
    );

    let adjusted = 0;
    let recorded = 0;
    let skippedNoDemand = 0;

    for (const variant of candidates) {
      const thresholds = calculateMonthlyThresholds(demandByVariant.get(variant.id) ?? 0);
      if (!thresholds) {
        skippedNoDemand += 1;
        continue;
      }

      const changed = variant.minStock !== thresholds.minStock || variant.maxStock !== thresholds.maxStock;
      if (changed) {
        await transaction.productVariant.update({
          where: { id: variant.id },
          data: {
            minStock: thresholds.minStock,
            maxStock: thresholds.maxStock,
          },
        });
        await syncReorderAlert(transaction, {
          ...variant,
          minStock: thresholds.minStock,
          maxStock: thresholds.maxStock,
        });
        adjusted += 1;
      }

      await transaction.minMaxThresholdAdjustment.upsert({
        where: {
          variantId_period: {
            variantId: variant.id,
            period: adjustmentPeriod,
          },
        },
        create: {
          variantId: variant.id,
          period: adjustmentPeriod,
          averageMonthlyDemand: thresholds.averageMonthlyDemand.toFixed(2),
          previousMinStock: variant.minStock,
          previousMaxStock: variant.maxStock,
          minStock: thresholds.minStock,
          maxStock: thresholds.maxStock,
        },
        update: {
          averageMonthlyDemand: thresholds.averageMonthlyDemand.toFixed(2),
          previousMinStock: variant.minStock,
          previousMaxStock: variant.maxStock,
          minStock: thresholds.minStock,
          maxStock: thresholds.maxStock,
        },
      });
      recorded += 1;
    }

    return {
      adjusted,
      recorded,
      skippedNoDemand,
      alreadyAdjusted: alreadyAdjustedIds.size,
    };
  });

  return {
    period: window.period,
    ...result,
  };
}

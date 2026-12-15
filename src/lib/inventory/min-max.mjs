export const MIN_MAX_HISTORY_MONTHS = 3;
export const MIN_MAX_SAFETY_MULTIPLIER = 1.2;

export function getMonthlyAdjustmentWindow(now = new Date(), { includeCurrentMonth = false } = {}) {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const historyStartMonth = month - MIN_MAX_HISTORY_MONTHS + (includeCurrentMonth ? 1 : 0);

  return {
    period: `${year}-${String(month + 1).padStart(2, "0")}`,
    start: new Date(Date.UTC(year, historyStartMonth, 1)),
    end: includeCurrentMonth ? now : new Date(Date.UTC(year, month, 1)),
  };
}

export function calculateMonthlyThresholds(totalDemand) {
  if (!Number.isInteger(totalDemand) || totalDemand < 0) {
    throw new TypeError("Total demand must be a non-negative integer.");
  }

  const averageMonthlyDemand = totalDemand / MIN_MAX_HISTORY_MONTHS;
  if (averageMonthlyDemand === 0) return null;

  const minStock = Math.ceil(averageMonthlyDemand * MIN_MAX_SAFETY_MULTIPLIER);
  const maxStock = Math.max(1, minStock + Math.ceil(averageMonthlyDemand));

  return {
    averageMonthlyDemand,
    minStock,
    maxStock,
  };
}

export async function syncReorderAlert(transaction, variant) {
  const reorderQuantity = Math.max(0, variant.maxStock - variant.quantity);

  if (variant.quantity <= variant.minStock) {
    const existing = await transaction.reorderAlert.findUnique({
      where: { variantId: variant.id },
    });

    if (!existing) {
      await transaction.reorderAlert.create({
        data: {
          variantId: variant.id,
          quantity: reorderQuantity,
          status: "PENDING",
        },
      });
    } else if (["PENDING", "RECEIVED"].includes(existing.status)) {
      await transaction.reorderAlert.update({
        where: { variantId: variant.id },
        data: {
          quantity: reorderQuantity,
          status: "PENDING",
        },
      });
    }
    return;
  }

  await transaction.reorderAlert.deleteMany({
    where: {
      variantId: variant.id,
      status: { in: ["PENDING", "ORDERED"] },
    },
  });
}

import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateMonthlyThresholds,
  getMonthlyAdjustmentWindow,
  syncReorderAlert,
} from "../../src/lib/inventory/min-max.mjs";

test("calculates thresholds from three complete months of demand", () => {
  assert.deepEqual(calculateMonthlyThresholds(90), {
    averageMonthlyDemand: 30,
    minStock: 36,
    maxStock: 66,
  });
});

test("rounds fractional thresholds up", () => {
  assert.deepEqual(calculateMonthlyThresholds(20), {
    averageMonthlyDemand: 20 / 3,
    minStock: 8,
    maxStock: 15,
  });
});

test("does not calculate thresholds without demand", () => {
  assert.equal(calculateMonthlyThresholds(0), null);
});

test("uses the current month as period and the prior three months as history", () => {
  const window = getMonthlyAdjustmentWindow(new Date("2026-12-15T00:00:00Z"));

  assert.equal(window.period, "2026-12");
  assert.equal(window.start.toISOString(), "2026-09-01T00:00:00.000Z");
  assert.equal(window.end.toISOString(), "2026-12-01T00:00:00.000Z");
});

test("includes the current month for a manual recalculation", () => {
  const window = getMonthlyAdjustmentWindow(
    new Date("2026-12-15T12:00:00Z"),
    { includeCurrentMonth: true },
  );

  assert.equal(window.period, "2026-12");
  assert.equal(window.start.toISOString(), "2026-10-01T00:00:00.000Z");
  assert.equal(window.end.toISOString(), "2026-12-15T12:00:00.000Z");
});

test("refreshes a pending alert quantity", async () => {
  const calls = [];
  const transaction = {
    reorderAlert: {
      findUnique: async () => ({ status: "PENDING" }),
      update: async (input) => calls.push(input),
    },
  };

  await syncReorderAlert(transaction, {
    id: "variant-1",
    quantity: 3,
    minStock: 10,
    maxStock: 50,
  });

  assert.deepEqual(calls, [{
    where: { variantId: "variant-1" },
    data: { quantity: 47, status: "PENDING" },
  }]);
});

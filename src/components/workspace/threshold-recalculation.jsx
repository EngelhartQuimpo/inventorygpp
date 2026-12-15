"use client";

import { useActionState } from "react";
import { Calculator } from "lucide-react";
import { recalculateMinMaxThresholds } from "../../lib/inventory/actions";

export default function ThresholdRecalculation() {
  const [state, action, pending] = useActionState(recalculateMinMaxThresholds, null);

  return (
    <section className="surface settings-section">
      <div className="settings-section-title">
        <span className="settings-icon"><Calculator size={18} /></span>
        <div>
          <h2>Inventory thresholds</h2>
          <p>Recalculate Min-Max limits from the latest three months of sales</p>
        </div>
      </div>
      <form action={action} className="threshold-recalculation">
        <p>
          This runs the same adjustment used by the monthly scheduler. Variants
          without sales history keep their current limits.
        </p>
        {state?.error ? <p className="form-error" role="alert">{state.error}</p> : null}
        {state?.success ? <p className="form-success" role="status">{state.message}</p> : null}
        <button type="submit" className="button-primary" disabled={pending}>
          {pending ? "Recalculating..." : "Recalculate Thresholds Now"}
        </button>
      </form>
    </section>
  );
}

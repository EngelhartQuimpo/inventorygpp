"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Check, Pencil, ShoppingCart, X } from "lucide-react";
import { formatDate, peso } from "../../lib/inventory/demo-data";
import { updateReorderQuantity, updateReorderStatus } from "../../lib/inventory/actions";
import { PageHeader } from "./shared";

const tabs = [["PENDING", "Pending"], ["ORDERED", "Ordered"], ["RECEIVED", "Received"], ["DISMISSED", "Dismissed"], ["ALL", "All"]];

export default function ReorderView({ reorders, role = "staff" }) {
  const [selected, setSelected] = useState("PENDING");
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [quantityDraft, setQuantityDraft] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const canManage = role === "admin" || role === "manager";
  const filtered = useMemo(() => selected === "ALL" ? reorders : reorders.filter((item) => item.status === selected), [reorders, selected]);
  const counts = Object.fromEntries(tabs.map(([status]) => [status, status === "ALL" ? reorders.length : reorders.filter((item) => item.status === status).length]));

  function changeStatus(id, status) {
    const formData = new FormData();
    formData.set("id", id); formData.set("status", status);
    setError("");
    startTransition(async () => {
      const result = await updateReorderStatus(formData);
      if (result?.success) router.refresh();
      else setError(result?.error || "Could not update this reorder alert.");
    });
  }

  function saveQuantity(event, id) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("id", id);
    setError("");
    startTransition(async () => {
      const result = await updateReorderQuantity(formData);
      if (result?.success) {
        setEditingId(null);
        router.refresh();
      } else {
        setError(result?.error || "Could not update this reorder quantity.");
      }
    });
  }

  return (
    <main className="workspace-content reorder-alerts-page">
      <PageHeader title="Reorder Alerts" subtitle="Min-Max alerts for exact product variations" />
      <div className="tab-list" role="tablist">
        {tabs.map(([status, label]) => (
          <button
            type="button"
            role="tab"
            aria-selected={selected === status}
            className={`filter-tab ${selected === status ? "is-selected" : ""}`}
            key={status}
            onClick={() => setSelected(status)}
          >
            {label} <span>{counts[status]}</span>
          </button>
        ))}
      </div>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Product / variation</th>
              <th>SKU</th>
              <th>Stock</th>
              <th>Min / Max</th>
              <th>Reorder qty</th>
              {canManage ? <th>Est. cost</th> : null}
              <th>Priority</th>
              <th>Status</th>
              <th>Created</th>
              {canManage ? <th>Actions</th> : null}
            </tr>
          </thead>
          <tbody>
            {filtered.map((item) => {
              const priority = item.product.quantity === 0
                ? "Critical"
                : item.product.quantity <= item.product.minStock / 2 ? "High" : "Normal";
              const variantDetails = [item.product.storage, item.product.color].filter(Boolean).join(" · ");
              const isEditing = editingId === item.id;
              const quantityFormId = `reorder-quantity-${item.id}`;
              const estimateQuantity = isEditing
                && Number.isSafeInteger(Number(quantityDraft))
                && Number(quantityDraft) > 0
                ? Number(quantityDraft)
                : item.quantity;

              return (
                <tr key={item.id}>
                  <td>
                    <strong>{item.product.name}</strong>
                    {variantDetails ? <span className="table-secondary">{variantDetails}</span> : null}
                  </td>
                  <td className="mono-cell">{item.product.sku || "—"}</td>
                  <td className="text-red">{item.product.quantity}</td>
                  <td>{item.product.minStock} / {item.product.maxStock}</td>
                  <td>
                    {isEditing ? (
                      <form id={quantityFormId} className="reorder-quantity-form" onSubmit={(event) => saveQuantity(event, item.id)}>
                        <input
                          aria-label={`Reorder quantity for ${item.product.name}`}
                          name="quantity"
                          type="number"
                          min="1"
                          max="2147483647"
                          step="1"
                          required
                          value={quantityDraft}
                          onChange={(event) => setQuantityDraft(event.target.value)}
                          disabled={pending}
                        />
                      </form>
                    ) : (
                      <strong>{item.quantity}</strong>
                    )}
                  </td>
                  {canManage ? <td>{peso(estimateQuantity * item.product.costPrice)}</td> : null}
                  <td>
                    <span className={`status-pill ${priority === "Critical" ? "status-danger" : priority === "High" ? "status-warning" : "status-neutral"}`}>
                      {priority}
                    </span>
                  </td>
                  <td><span className={`status-pill status-${item.status.toLowerCase()}`}>{item.status}</span></td>
                  <td>{formatDate(item.createdAt, { dateStyle: "medium" })}</td>
                  {canManage ? (
                    <td>
                      <div className="row-actions">
                        {item.status === "PENDING" && isEditing ? (
                          <>
                            <button
                              className="icon-button action-green"
                              type="submit"
                              form={quantityFormId}
                              title="Confirm reorder quantity"
                              aria-label="Confirm reorder quantity"
                              disabled={pending}
                            >
                              <Check size={16} />
                            </button>
                            <button
                              className="icon-button"
                              type="button"
                              title="Cancel editing"
                              aria-label="Cancel editing"
                              disabled={pending}
                              onClick={() => {
                                setEditingId(null);
                                setQuantityDraft("");
                                setError("");
                              }}
                            >
                              <X size={15} />
                            </button>
                          </>
                        ) : null}
                        {item.status === "PENDING" && !isEditing ? (
                          <>
                            <button
                              className="icon-button"
                              type="button"
                              title="Edit reorder quantity"
                              aria-label={`Edit reorder quantity for ${item.product.name}`}
                              disabled={pending}
                              onClick={() => {
                                setError("");
                                setQuantityDraft(String(item.quantity));
                                setEditingId(item.id);
                              }}
                            >
                              <Pencil size={15} />
                            </button>
                            <button className="icon-button action-green" type="button" title="Mark ordered" aria-label="Mark ordered" disabled={pending} onClick={() => changeStatus(item.id, "ORDERED")}>
                              <ShoppingCart size={15} />
                            </button>
                          </>
                        ) : null}
                        {item.status === "ORDERED" ? (
                          <button className="icon-button action-green" type="button" title="Receive stock" aria-label="Receive stock" disabled={pending} onClick={() => changeStatus(item.id, "RECEIVED")}>
                            <Check size={16} />
                          </button>
                        ) : null}
                        {["PENDING", "ORDERED"].includes(item.status) && !isEditing ? (
                          <button className="icon-button" type="button" title="Dismiss" aria-label="Dismiss" disabled={pending} onClick={() => changeStatus(item.id, "DISMISSED")}>
                            <X size={15} />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  ) : null}
                </tr>
              );
            })}
            {filtered.length === 0 ? (
              <tr><td colSpan={canManage ? 10 : 9} className="empty-table">No reorder alerts in this view.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </main>
  );
}

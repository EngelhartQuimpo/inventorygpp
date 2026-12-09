"use client";

import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Search } from "lucide-react";
import { formatDate } from "../../lib/inventory/demo-data";
import { PageHeader, SearchField, SelectField } from "./shared";

const movementLabels = { SALE: "Customer sale", RESTOCK: "Stock received", ADJUSTMENT: "Stock adjustment", DELETE: "Product deleted" };

function getMovementDescription(movement) {
  const actor = [movement.actorName, movement.actorRole].filter(Boolean).join(" · ");
  let description;
  if (actor && movement.reference === "product-add") description = `Added by ${actor}`;
  else if (actor && movement.reference === "product-edit") description = `Edited by ${actor}`;
  else if (actor && movement.reference === "variation-add") description = `Variation added by ${actor}`;
  else if (actor && movement.reference === "variant-edit") description = `Variation edited by ${actor}`;
  else if (movement.type === "DELETE") description = actor ? `Deleted by ${actor}` : movementLabels.DELETE;
  else description = actor || movementLabels[movement.type];
  return [description, movement.reference, movement.reference === "product-edit" ? movement.note : null]
    .filter(Boolean)
    .join(" · ");
}

export default function StockMovementsView({ movements }) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const visible = useMemo(() => movements.filter((movement) => `${movement.product.name} ${movement.product.brand || ""} ${movement.variant?.sku || movement.variantSku || ""} ${movement.actorName || ""} ${movement.actorRole || ""} ${movement.reference || ""} ${movement.note || ""}`.toLowerCase().includes(query.toLowerCase()) && (type === "all" || movement.type === type)), [movements, query, type]);

  return <main className="workspace-content stock-movements-page"><PageHeader title="Stock Movements" subtitle="Track inventory changes by product variation" /><div className="table-toolbar"><SearchField value={query} onChange={setQuery} placeholder="Search by product, SKU, user, or reference..." /><SelectField value={type} onChange={setType} label="Filter movement type"><option value="all">All types</option><option value="SALE">Sales</option><option value="RESTOCK">Restocks</option><option value="ADJUSTMENT">Adjustments</option><option value="DELETE">Product deletions</option></SelectField></div><section className="movement-list">{visible.map((movement) => { const incoming = movement.quantity > 0; const neutral = movement.quantity === 0; const detail = [movement.product.brand, movement.variant?.storage || movement.variantStorage, movement.variant?.color || movement.variantColor, movement.variant?.sku || movement.variantSku].filter(Boolean).join(" · "); return <article className="movement-row" key={movement.id}><span className={`movement-icon ${neutral ? "movement-neutral" : incoming ? "movement-in" : "movement-out"}`}>{incoming ? <ArrowDownRight size={18} /> : <ArrowUpRight size={18} />}</span><div className="movement-product"><strong>{movement.product.name}</strong><span>{detail ? `${detail} · ` : ""}{getMovementDescription(movement)}</span></div><div className="movement-quantity"><strong className={neutral ? "" : incoming ? "text-green" : "text-red"}>{incoming ? "+" : ""}{movement.quantity}</strong><span>{formatDate(movement.createdAt)}</span></div></article>; })}{visible.length === 0 ? <p className="empty-table">No stock movements match these filters.</p> : null}</section></main>;
}
"use client";

import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Search } from "lucide-react";
import { formatDate } from "../../lib/inventory/demo-data";
import { PageHeader, SearchField, SelectField } from "./shared";

const movementLabels = { SALE: "Customer sale", RESTOCK: "Stock received", ADJUSTMENT: "Stock adjustment", DELETE: "Product deleted" };

function getMovementDescription(movement) {
  const actor = [movement.actorName, movement.actorRole].filter(Boolean).join(" · ");
  const description = movement.type === "DELETE"
    ? actor ? `Deleted by ${actor}` : movementLabels.DELETE
    : actor || movementLabels[movement.type];
  return movement.reference ? `${description} · ${movement.reference}` : description;
}

export default function StockMovementsView({ movements }) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const visible = useMemo(() => movements.filter((movement) => `${movement.product.name} ${movement.actorName || ""} ${movement.actorRole || ""} ${movement.reference || ""}`.toLowerCase().includes(query.toLowerCase()) && (type === "all" || movement.type === type)), [movements, query, type]);

  return <main className="workspace-content stock-movements-page"><PageHeader title="Stock Movements" subtitle="Track all inventory changes" /><div className="table-toolbar"><SearchField value={query} onChange={setQuery} placeholder="Search by product, user, or reference..." /><SelectField value={type} onChange={setType} label="Filter movement type"><option value="all">All types</option><option value="SALE">Sales</option><option value="RESTOCK">Restocks</option><option value="ADJUSTMENT">Adjustments</option><option value="DELETE">Product deletions</option></SelectField></div><section className="movement-list">{visible.map((movement) => { const incoming = movement.quantity > 0; return <article className="movement-row" key={movement.id}><span className={`movement-icon ${incoming ? "movement-in" : "movement-out"}`}>{incoming ? <ArrowDownRight size={18} /> : <ArrowUpRight size={18} />}</span><div className="movement-product"><strong>{movement.product.name}</strong><span>{getMovementDescription(movement)}</span></div><div className="movement-quantity"><strong className={incoming ? "text-green" : "text-red"}>{incoming ? "+" : ""}{movement.quantity}</strong><span>{formatDate(movement.createdAt)}</span></div></article>; })}{visible.length === 0 ? <p className="empty-table">No stock movements match these filters.</p> : null}</section></main>;
}
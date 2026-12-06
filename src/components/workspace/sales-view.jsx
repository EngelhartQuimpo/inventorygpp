"use client";

import { useEffect, useMemo, useState, useActionState } from "react";
import { useRouter } from "next/navigation";
import { Download, Plus, Search } from "lucide-react";
import { formatDate, peso } from "../../lib/inventory/demo-data";
import { recordSale } from "../../lib/inventory/actions";
import { Dialog, PageHeader, SearchField, SelectField } from "./shared";

export default function SalesView({ data, role = "admin" }) {
  const { sales, products } = data;
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState("all");
  const [isOpen, setIsOpen] = useState(false);
  const router = useRouter();
  const [state, action, pending] = useActionState(recordSale, null);
  const filtered = useMemo(() => sales.filter((sale) => `${sale.product?.name} ${sale.customer} ${sale.reference}`.toLowerCase().includes(query.toLowerCase())), [sales, query]);
  const revenue = filtered.reduce((total, sale) => total + sale.quantity * Number(sale.unitPrice), 0);
  const profit = filtered.reduce((total, sale) => total + sale.quantity * (Number(sale.unitPrice) - Number(sale.costPrice)), 0);

  useEffect(() => { if (state?.success) { setIsOpen(false); router.refresh(); } }, [state, router]);

  function exportCsv() {
    const rows = role === "staff"
      ? [["Date", "Reference", "Product", "Qty", "Unit price", "Total", "Customer"], ...filtered.map((sale) => [formatDate(sale.createdAt), sale.reference, sale.product?.name, sale.quantity, sale.unitPrice, sale.quantity * sale.unitPrice, sale.customer || ""])]
      : [["Date", "Reference", "Product", "Qty", "Unit price", "Total", "Profit", "Customer"], ...filtered.map((sale) => [formatDate(sale.createdAt), sale.reference, sale.product?.name, sale.quantity, sale.unitPrice, sale.quantity * sale.unitPrice, sale.quantity * (sale.unitPrice - sale.costPrice), sale.customer || ""])];
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\n")], { type: "text/csv" }));
    link.download = "gpp-sales.csv"; link.click(); URL.revokeObjectURL(link.href);
  }

  return (
    <main className="workspace-content sales-page">
      <PageHeader title="Sales" subtitle={`${sales.length} transactions`} actions={<><button type="button" className="button-secondary" onClick={exportCsv}><Download size={15} /> Export CSV</button><button type="button" className="button-primary" onClick={() => setIsOpen(true)}><Plus size={15} /> New Sale</button></>} />
      <div className="metric-grid sales-metrics"><div className="metric-card"><div><p>Revenue</p><strong>{peso(revenue)}</strong></div><span className="metric-icon tone-blue"><span>◉</span></span></div>{role !== "staff" ? <div className="metric-card"><div><p>Profit</p><strong>{peso(profit)}</strong></div><span className="metric-icon tone-green">↗</span></div> : null}<div className="metric-card"><div><p>Avg. order</p><strong>{peso(sales.length ? revenue / sales.length : 0)}</strong></div><span className="metric-icon tone-violet">▥</span></div></div>
      <div className="table-toolbar sales-toolbar"><SearchField value={query} onChange={setQuery} placeholder="Search sales..." /><SelectField value={period} onChange={setPeriod} label="Filter sales by period"><option value="all">All time</option><option value="month">This month</option><option value="year">This year</option></SelectField></div>
      <div className="table-wrap"><table className="data-table"><thead><tr><th>Date</th><th>Product</th><th>Qty</th><th>Unit price</th><th>Total</th>{role !== "staff" ? <th>Profit</th> : null}<th>Customer</th></tr></thead><tbody>{filtered.map((sale) => <tr key={sale.id}><td>{formatDate(sale.createdAt)}</td><td><strong>{sale.product?.name}</strong><span className="table-secondary">{sale.product?.category}</span></td><td>{sale.quantity}</td><td>{peso(sale.unitPrice)}</td><td><strong>{peso(sale.unitPrice * sale.quantity)}</strong></td>{role !== "staff" ? <td className="text-green">{peso((sale.unitPrice - sale.costPrice) * sale.quantity)}</td> : null}<td>{sale.customer || "Walk-in"}</td></tr>)}{filtered.length === 0 ? <tr><td colSpan={role === "staff" ? "6" : "7"} className="empty-table">No sales found.</td></tr> : null}</tbody></table></div>
      {isOpen ? <Dialog title="New Sale" description="Record a sale and update inventory immediately." onClose={() => setIsOpen(false)}><form action={action} className="dialog-form"><label>Product<select name="productId" required defaultValue=""><option value="" disabled>Select a product</option>{products.map((product) => <option key={product.id} value={product.id} disabled={product.quantity < 1}>{product.name} · {product.quantity} available · {peso(product.price)}</option>)}</select></label><div className="form-grid"><label>Quantity<input name="quantity" type="number" min="1" defaultValue="1" required /></label><label>Customer<input name="customer" placeholder="Customer name" /></label></div>{state?.error ? <p className="form-error">{state.error}</p> : null}<div className="dialog-actions"><button type="button" className="button-secondary" onClick={() => setIsOpen(false)}>Cancel</button><button className="button-primary" type="submit" disabled={pending || !process.env.NEXT_PUBLIC_HEXCLAVE_PROJECT_ID}>{pending ? "Recording..." : "Record Sale"}</button></div>{!process.env.NEXT_PUBLIC_HEXCLAVE_PROJECT_ID ? <p className="preview-note"><Search size={13} /> Connect the services in SETUP.md to save records.</p> : null}</form></Dialog> : null}
    </main>
  );
}
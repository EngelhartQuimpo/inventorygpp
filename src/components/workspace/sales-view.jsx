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
  const [variantQuery, setVariantQuery] = useState("");
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [variantMenuOpen, setVariantMenuOpen] = useState(false);
  const router = useRouter();
  const [state, action, pending] = useActionState(recordSale, null);
  const activeProducts = products.filter((product) => product.status === "ACTIVE");
  const variantMatches = useMemo(() => {
    const search = variantQuery.trim().toLowerCase();
    return activeProducts.filter((product) => (
      `${product.name} ${product.brand || ""} ${product.storage || ""} ${product.color || ""} ${product.sku || ""}`
        .toLowerCase()
        .includes(search)
    ));
  }, [activeProducts, variantQuery]);
  const filtered = useMemo(() => sales.filter((sale) => {
    const matchesQuery = `${sale.product?.name} ${sale.variant?.sku || sale.variantSku || ""} ${sale.customer || ""} ${sale.reference}`.toLowerCase().includes(query.toLowerCase());
    if (!matchesQuery) return false;
    if (period === "all") return true;
    const saleDate = new Date(sale.createdAt);
    const now = new Date();
    if (period === "month") return saleDate.getFullYear() === now.getFullYear() && saleDate.getMonth() === now.getMonth();
    if (period === "year") return saleDate.getFullYear() === now.getFullYear();
    return true;
  }), [sales, query, period]);
  const revenue = filtered.reduce((total, sale) => total + sale.quantity * Number(sale.unitPrice), 0);
  const profit = filtered.reduce((total, sale) => total + sale.quantity * (Number(sale.unitPrice) - Number(sale.costPrice)), 0);

  useEffect(() => {
    if (state?.success) {
      setIsOpen(false);
      setSelectedVariantId("");
      setVariantQuery("");
      router.refresh();
    }
  }, [state, router]);

  function exportCsv() {
    const safeCell = (value) => {
      const text = String(value ?? "");
      const safe = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
      return `"${safe.replaceAll('"', '""')}"`;
    };
    const variantDetail = (sale) => [sale.variant?.storage || sale.variantStorage, sale.variant?.color || sale.variantColor].filter(Boolean).join(" · ");
    const rows = role === "staff"
      ? [["Date", "Reference", "Product", "Variation", "SKU", "Qty", "Unit price", "Total", "Customer"], ...filtered.map((sale) => [formatDate(sale.createdAt), sale.reference, sale.product?.name, variantDetail(sale), sale.variant?.sku || sale.variantSku || "", sale.quantity, sale.unitPrice, sale.quantity * sale.unitPrice, sale.customer || ""])]
      : [["Date", "Reference", "Product", "Variation", "SKU", "Qty", "Unit price", "Total", "Profit", "Customer"], ...filtered.map((sale) => [formatDate(sale.createdAt), sale.reference, sale.product?.name, variantDetail(sale), sale.variant?.sku || sale.variantSku || "", sale.quantity, sale.unitPrice, sale.quantity * sale.unitPrice, sale.quantity * (sale.unitPrice - sale.costPrice), sale.customer || ""])];
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([rows.map((row) => row.map(safeCell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    link.download = "gpp-sales.csv"; link.click(); URL.revokeObjectURL(link.href);
  }

  return (
    <main className="workspace-content sales-page">
      <PageHeader title="Sales" subtitle={`${sales.length} transactions`} actions={<><button type="button" className="button-secondary" onClick={exportCsv}><Download size={15} /> Export CSV</button><button type="button" className="button-primary" onClick={() => setIsOpen(true)}><Plus size={15} /> New Sale</button></>} />
      <div className="metric-grid sales-metrics"><div className="metric-card"><div><p>Revenue</p><strong>{peso(revenue)}</strong></div><span className="metric-icon tone-blue"><span>◉</span></span></div>{role !== "staff" ? <div className="metric-card"><div><p>Profit</p><strong>{peso(profit)}</strong></div><span className="metric-icon tone-green">↗</span></div> : null}<div className="metric-card"><div><p>Avg. order</p><strong>{peso(sales.length ? revenue / sales.length : 0)}</strong></div><span className="metric-icon tone-violet">▥</span></div></div>
      <div className="table-toolbar sales-toolbar"><SearchField value={query} onChange={setQuery} placeholder="Search sales..." /><SelectField value={period} onChange={setPeriod} label="Filter sales by period"><option value="all">All time</option><option value="month">This month</option><option value="year">This year</option></SelectField></div>
      <div className="table-wrap"><table className="data-table"><thead><tr><th>Date</th><th>Product / variation</th><th>SKU</th><th>Qty</th><th>Unit price</th><th>Total</th>{role !== "staff" ? <th>Profit</th> : null}<th>Customer</th></tr></thead><tbody>{filtered.map((sale) => <tr key={sale.id}><td>{formatDate(sale.createdAt)}</td><td><strong>{sale.product?.name || "Deleted product"}</strong><span className="table-secondary">{[sale.variant?.storage || sale.variantStorage, sale.variant?.color || sale.variantColor].filter(Boolean).join(" · ") || sale.product?.category}</span></td><td className="mono-cell">{sale.variant?.sku || sale.variantSku || "—"}</td><td>{sale.quantity}</td><td>{peso(sale.unitPrice)}</td><td><strong>{peso(sale.unitPrice * sale.quantity)}</strong></td>{role !== "staff" ? <td className="text-green">{peso((sale.unitPrice - sale.costPrice) * sale.quantity)}</td> : null}<td>{sale.customer || "Walk-in"}</td></tr>)}{filtered.length === 0 ? <tr><td colSpan={role === "staff" ? "7" : "8"} className="empty-table">No sales found.</td></tr> : null}</tbody></table></div>
      {isOpen ? (
        <Dialog
          title="New Sale"
          description="Record a sale for one exact variation and update its stock."
          onClose={() => setIsOpen(false)}
        >
          <form action={action} className="dialog-form">
            <label>Product variation
              <div className="variant-search">
                <Search size={15} />
                <input
                  type="search"
                  value={variantQuery}
                  onChange={(event) => {
                    setVariantQuery(event.target.value);
                    setSelectedVariantId("");
                    setVariantMenuOpen(true);
                  }}
                  onFocus={() => setVariantMenuOpen(true)}
                  placeholder="Search product, brand, SKU, storage, or color"
                  autoComplete="off"
                />
                {variantMenuOpen ? (
                  <div className="variant-search-results" role="listbox">
                    {variantMatches.map((product) => (
                      <button
                        type="button"
                        role="option"
                        aria-selected={selectedVariantId === product.id}
                        key={product.id}
                        disabled={product.quantity < 1}
                        onClick={() => {
                          setSelectedVariantId(product.id);
                          setVariantQuery(`${product.name} — ${[product.storage, product.color].filter(Boolean).join(" · ") || product.sku}`);
                          setVariantMenuOpen(false);
                        }}
                      >
                        <span><strong>{product.name}</strong><small>{[product.storage, product.color].filter(Boolean).join(" · ") || product.sku} · {product.sku}</small></span>
                        <b>{product.quantity} available · {peso(product.price)}</b>
                      </button>
                    ))}
                    {variantMatches.length === 0 ? <p>No matching products.</p> : null}
                  </div>
                ) : null}
              </div>
              <input type="hidden" name="variantId" value={selectedVariantId} required />
            </label>
            <div className="form-grid">
              <label>Quantity<input name="quantity" type="number" min="1" defaultValue="1" required /></label>
              <label>Customer<input name="customer" maxLength={200} placeholder="Customer name" /></label>
            </div>
            {state?.error ? <p className="form-error" role="alert">{state.error}</p> : null}
            <div className="dialog-actions">
              <button type="button" className="button-secondary" onClick={() => setIsOpen(false)}>Cancel</button>
              <button className="button-primary" type="submit" disabled={pending || !selectedVariantId || !process.env.NEXT_PUBLIC_HEXCLAVE_PROJECT_ID}>
                {pending ? "Recording..." : "Record Sale"}
              </button>
            </div>
            {!process.env.NEXT_PUBLIC_HEXCLAVE_PROJECT_ID ? <p className="preview-note"><Search size={13} /> Connect the services in SETUP.md to save records.</p> : null}
          </form>
        </Dialog>
      ) : null}
    </main>
  );
}
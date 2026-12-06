"use client";

import { ArrowDownToLine, ChartNoAxesCombined } from "lucide-react";
import { formatDate, peso } from "../../lib/inventory/demo-data";
import { PageHeader } from "./shared";

export default function ReportsView({ data, role = "admin" }) {
  const totalRevenue = data.sales.reduce((sum, sale) => sum + sale.quantity * Number(sale.unitPrice), 0);
  const totalProfit = data.sales.reduce((sum, sale) => sum + sale.quantity * (Number(sale.unitPrice) - Number(sale.costPrice)), 0);
  const categories = Object.entries(data.products.reduce((groups, product) => ({ ...groups, [product.category]: (groups[product.category] || 0) + product.quantity }), {}));
  const salesByDate = new Map();
  data.sales.forEach((sale) => {
    const saleDate = new Date(sale.createdAt);
    if (Number.isNaN(saleDate.getTime())) return;
    const dateKey = saleDate.toISOString().slice(0, 10);
    salesByDate.set(dateKey, (salesByDate.get(dateKey) || 0) + sale.quantity * Number(sale.unitPrice));
  });
  const lastSaleDate = salesByDate.size ? new Date(`${[...salesByDate.keys()].sort().at(-1)}T12:00:00Z`) : new Date();
  const trend = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(lastSaleDate);
    date.setUTCDate(date.getUTCDate() - (6 - index));
    const key = date.toISOString().slice(0, 10);
    return { key, label: new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone: "UTC" }).format(date), revenue: salesByDate.get(key) || 0 };
  });
  const chartTop = 20;
  const chartBottom = 190;
  const chartLeft = 64;
  const chartRight = 700;
  const chartMax = Math.max(1, ...trend.map((day) => day.revenue));
  const chartPoints = trend.map((day, index) => ({
    ...day,
    x: chartLeft + (chartRight - chartLeft) * index / (trend.length - 1),
    y: chartBottom - day.revenue / chartMax * (chartBottom - chartTop),
  }));
  const compactPeso = (amount) => new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", notation: "compact", maximumFractionDigits: 1 }).format(amount);
  function exportReport() {
    const stockValuation = data.products.reduce((sum, product) => sum + product.quantity * Number(product.costPrice), 0);
    const rows = [
      ["Report", "GPP Inventory Report"],
      ["Generated", new Date().toLocaleString("en-PH")],
      [],
      ["Summary", "Amount"],
      ["Total revenue", totalRevenue],
      ...(role !== "staff" ? [["Gross profit", totalProfit]] : []),
      ["Stock valuation", stockValuation],
      [],
      ["Sales trend - latest seven days"],
      ["Date", "Revenue"],
      ...trend.map((day) => [day.key, day.revenue]),
      [],
      ["Inventory by category"],
      ["Category", "Units"],
      ...categories,
      [],
      ["Sales"],
      role === "staff"
        ? ["Date", "Reference", "Product", "Quantity", "Unit price", "Total", "Customer"]
        : ["Date", "Reference", "Product", "Quantity", "Unit price", "Total", "Profit", "Customer"],
      ...data.sales.map((sale) => role === "staff"
        ? [formatDate(sale.createdAt), sale.reference, sale.product?.name || "Deleted product", sale.quantity, Number(sale.unitPrice), sale.quantity * Number(sale.unitPrice), sale.customer || "Walk-in"]
        : [formatDate(sale.createdAt), sale.reference, sale.product?.name || "Deleted product", sale.quantity, Number(sale.unitPrice), sale.quantity * Number(sale.unitPrice), sale.quantity * (Number(sale.unitPrice) - Number(sale.costPrice)), sale.customer || "Walk-in"]),
    ];
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "gpp-report.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <main className="workspace-content reports-page">
      <PageHeader
        title="Reports"
        subtitle="Sales performance and stock valuation"
        actions={<button type="button" className="button-primary" onClick={exportReport}><ArrowDownToLine size={15} /> Export report</button>}
      />
      <div className="metric-grid report-metrics">
        <section className="metric-card"><div><p>Total revenue</p><strong>{peso(totalRevenue)}</strong></div><span className="metric-icon tone-green"><ChartNoAxesCombined size={18} /></span></section>
        {role !== "staff" ? <section className="metric-card"><div><p>Gross profit</p><strong>{peso(totalProfit)}</strong></div><span className="metric-icon tone-gold">↗</span></section> : null}
        <section className="metric-card"><div><p>Stock valuation</p><strong>{peso(data.products.reduce((sum, product) => sum + product.quantity * product.costPrice, 0))}</strong></div><span className="metric-icon tone-blue">▦</span></section>
      </div>
      <section className="surface report-panel sales-trend-panel">
        <div className="surface-heading"><div><h2>Sales over time</h2><p>Daily revenue for the latest seven days of sales</p></div></div>
        {data.sales.length ? (
          <svg className="sales-trend-chart" viewBox="0 0 720 230" role="img" aria-label="Sales revenue over the latest seven days">
            <title>Sales revenue over the latest seven days</title>
            {[0, 0.5, 1].map((fraction) => {
              const y = chartBottom - fraction * (chartBottom - chartTop);
              return <g key={fraction}><line x1={chartLeft} y1={y} x2={chartRight} y2={y} className="sales-trend-grid" /><text x={chartLeft - 9} y={y + 4} textAnchor="end" className="sales-trend-label">{compactPeso(chartMax * fraction)}</text></g>;
            })}
            <polyline points={chartPoints.map((point) => `${point.x},${point.y}`).join(" ")} className="sales-trend-line" />
            {chartPoints.map((point) => <g key={point.key}><circle cx={point.x} cy={point.y} r="3.5" className="sales-trend-point"><title>{point.label}: {peso(point.revenue)}</title></circle><text x={point.x} y="218" textAnchor="middle" className="sales-trend-label">{point.label}</text></g>)}
          </svg>
        ) : <p className="sales-trend-empty">No sales data available yet.</p>}
      </section>
      <div className="report-grid">
        <section className="surface report-panel">
          <div className="surface-heading"><div><h2>Inventory by category</h2><p>Unit counts across active products</p></div></div>
          {categories.map(([category, quantity]) => (
            <div className="report-category" key={category}>
              <div><strong>{category}</strong><span>{quantity} units</span></div>
              <i><b style={{ width: `${Math.max(8, quantity / Math.max(1, data.products.reduce((sum, product) => sum + product.quantity, 0)) * 100)}%` }} /></i>
            </div>
          ))}
        </section>
        <section className="surface report-panel">
          <div className="surface-heading"><div><h2>Recent sales</h2><p>{data.sales.length} recorded transactions</p></div></div>
          {data.sales.map((sale) => <div className="report-sale" key={sale.id}><span>{formatDate(sale.createdAt, { dateStyle: "medium" })}</span><strong>{sale.product?.name || "Deleted product"}</strong><b>{peso(sale.quantity * sale.unitPrice)}</b></div>)}
        </section>
      </div>
    </main>
  );
}
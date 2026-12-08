"use client";

import { useMemo, useState } from "react";
import { ArrowDownToLine, CalendarDays, ChartNoAxesCombined } from "lucide-react";
import { peso } from "../../lib/inventory/demo-data";
import { PageHeader, SelectField } from "./shared";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function dateKey(date) {
  return date.toISOString().slice(0, 10);
}

function parseDateKey(value) {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function csvCell(value) {
  const text = String(value ?? "");
  const safe = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

function describeBucket(key, monthly) {
  const [year, month, day] = key.split("-").map(Number);
  return monthly ? `${MONTHS[month - 1]} ${year}` : `${MONTHS[month - 1]} ${day}`;
}

function formatRangeDate(date) {
  return new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export default function ReportsView({ data, now = new Date().toISOString() }) {
  const [range, setRange] = useState("7days");
  const referenceDate = new Date(now);
  const todayKey = dateKey(referenceDate);
  const [customStart, setCustomStart] = useState(() => {
    const start = new Date(`${todayKey}T00:00:00.000Z`);
    start.setUTCDate(start.getUTCDate() - 6);
    return dateKey(start);
  });
  const [customEnd, setCustomEnd] = useState(todayKey);
  const bounds = useMemo(() => {
    const end = new Date(now);
    end.setUTCHours(23, 59, 59, 999);
    const start = new Date(now);
    start.setUTCHours(0, 0, 0, 0);
    if (range === "7days") start.setUTCDate(start.getUTCDate() - 6);
    if (range === "month") start.setUTCDate(1);
    if (range === "custom") {
      const customStartDate = parseDateKey(customStart);
      const customEndDate = parseDateKey(customEnd);
      if (customStartDate && customEndDate && customStartDate <= customEndDate) {
        start.setTime(customStartDate.getTime());
        end.setTime(customEndDate.getTime());
        end.setUTCHours(23, 59, 59, 999);
      }
    }
    return { start, end };
  }, [range, customStart, customEnd, now]);

  const filteredSales = useMemo(() => data.sales.filter((sale) => {
    const time = new Date(sale.createdAt).getTime();
    return Number.isFinite(time) && time >= bounds.start.getTime() && time <= bounds.end.getTime();
  }), [data.sales, bounds]);
  const totalRevenue = filteredSales.reduce((sum, sale) => sum + sale.quantity * Number(sale.unitPrice), 0);
  const totalCost = filteredSales.reduce((sum, sale) => sum + sale.quantity * Number(sale.costPrice), 0);
  const totalProfit = totalRevenue - totalCost;
  const activeProducts = data.products.filter((variant) => variant.status === "ACTIVE");
  const stockCost = activeProducts.reduce((sum, variant) => sum + variant.quantity * Number(variant.costPrice), 0);
  const stockRetail = activeProducts.reduce((sum, variant) => sum + variant.quantity * Number(variant.price), 0);

  const groupedSales = Object.values(filteredSales.reduce((groups, sale) => {
    const productType = sale.variant?.product.productType || sale.product?.productType || "Other";
    const category = sale.product?.category || "Other";
    const key = `${productType}||${category}`;
    const row = groups[key] || { productType, category, units: 0, revenue: 0, cogs: 0, profit: 0 };
    row.units += sale.quantity;
    row.revenue += sale.quantity * Number(sale.unitPrice);
    row.cogs += sale.quantity * Number(sale.costPrice);
    row.profit = row.revenue - row.cogs;
    groups[key] = row;
    return groups;
  }, {})).sort((a, b) => b.revenue - a.revenue);

  const days = Math.max(1, Math.ceil((bounds.end.getTime() - bounds.start.getTime() + 1) / 86_400_000));
  const monthly = days > 45;
  const trend = useMemo(() => {
    const values = new Map();
    for (const sale of filteredSales) {
      const date = new Date(sale.createdAt);
      const key = monthly ? dateKey(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1))).slice(0, 7) : dateKey(date);
      values.set(key, (values.get(key) || 0) + sale.quantity * Number(sale.unitPrice));
    }
    const buckets = [];
    if (monthly) {
      const cursor = new Date(Date.UTC(bounds.start.getUTCFullYear(), bounds.start.getUTCMonth(), 1));
      const last = new Date(Date.UTC(bounds.end.getUTCFullYear(), bounds.end.getUTCMonth(), 1));
      while (cursor <= last) {
        const key = dateKey(cursor).slice(0, 7);
        buckets.push({ key, label: describeBucket(`${key}-01`, true), revenue: values.get(key) || 0 });
        cursor.setUTCMonth(cursor.getUTCMonth() + 1);
      }
    } else {
      const cursor = new Date(bounds.start);
      cursor.setUTCHours(0, 0, 0, 0);
      const last = new Date(bounds.end);
      last.setUTCHours(0, 0, 0, 0);
      while (cursor <= last) {
        const key = dateKey(cursor);
        buckets.push({ key, label: describeBucket(key, false), revenue: values.get(key) || 0 });
        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }
    }
    return buckets;
  }, [filteredSales, monthly, bounds]);
  const chartTop = 20;
  const chartBottom = 190;
  const chartLeft = 64;
  const chartRight = 700;
  const chartMax = Math.max(1, ...trend.map((day) => day.revenue));
  const chartPoints = trend.map((day, index) => ({
    ...day,
    x: chartLeft + (chartRight - chartLeft) * index / Math.max(trend.length - 1, 1),
    y: chartBottom - day.revenue / chartMax * (chartBottom - chartTop),
  }));
  const reorderByVariant = new Map(data.reorders.map((alert) => [alert.variantId || alert.variant?.id, alert]));
  const variantPerformance = data.products.map((variant) => {
    const unitsSold = filteredSales.filter((sale) => sale.variantId === variant.id).reduce((sum, sale) => sum + sale.quantity, 0);
    const alert = reorderByVariant.get(variant.id);
    return {
      ...variant,
      unitsSold,
      stockCost: variant.quantity * Number(variant.costPrice),
      stockRetail: variant.quantity * Number(variant.price),
      reorderStatus: alert?.status || (variant.quantity <= variant.minStock ? "REORDER" : "Healthy"),
    };
  }).sort((a, b) => b.unitsSold - a.unitsSold || a.quantity - b.quantity);

  function exportReport() {
    const rows = [
      ["Report", "GPP Inventory Report"],
      ["Range", range],
      ["Start date", dateKey(bounds.start)],
      ["End date", dateKey(bounds.end)],
      ["Generated", new Date().toISOString()],
      [],
      ["Summary", "Amount"],
      ["Revenue", totalRevenue],
      ["Cost of goods sold", totalCost],
      ["Gross profit", totalProfit],
      ["Profit margin (%)", totalRevenue ? totalProfit / totalRevenue * 100 : 0],
      ["Current stock value at cost", stockCost],
      ["Current stock value at retail", stockRetail],
      [],
      ["Sales by product type and category"],
      ["Product type", "Category", "Units sold", "Gross revenue", "COGS", "Gross profit", "Profit margin (%)"],
      ...groupedSales.map((row) => [row.productType, row.category, row.units, row.revenue, row.cogs, row.profit, row.revenue ? row.profit / row.revenue * 100 : 0]),
      [],
      ["Variant performance and stock valuation"],
      ["Product", "Product type", "Category", "Storage / Size", "Color", "SKU", "Units sold", "Stock", "Stock cost value", "Stock retail value", "Reorder status"],
      ...variantPerformance.map((variant) => [variant.name, variant.productType, variant.category, variant.storage || "", variant.color || "", variant.sku, variant.unitsSold, variant.quantity, variant.stockCost, variant.stockRetail, variant.reorderStatus]),
      [],
      ["Sales trend"],
      ["Period", "Revenue"],
      ...trend.map((day) => [day.key, day.revenue]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "gpp-report.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <main className="workspace-content reports-page">
      <PageHeader title="Reports" subtitle="Sales performance, product mix, and stock valuation" actions={<button type="button" className="button-primary" onClick={exportReport}><ArrowDownToLine size={15} /> Export report</button>} />
      <div className="report-filters">
        <SelectField value={range} onChange={setRange} label="Report date range">
          <option value="today">Today</option><option value="7days">Last 7 days</option><option value="month">This month</option><option value="custom">Custom date range</option>
        </SelectField>
        {range === "custom" ? <div className="custom-date-range"><label>From<input type="date" value={customStart} max={customEnd} onChange={(event) => setCustomStart(event.target.value)} /></label><label>To<input type="date" value={customEnd} min={customStart} max={todayKey} onChange={(event) => setCustomEnd(event.target.value)} /></label></div> : null}
        <div className="report-date-card">
          <CalendarDays size={18} aria-hidden="true" />
          <div><span>Report period</span><strong>{formatRangeDate(bounds.start)} – {formatRangeDate(bounds.end)}</strong></div>
        </div>
      </div>
      <div className="metric-grid report-metrics">
        <section className="metric-card"><div><p>Revenue</p><strong>{peso(totalRevenue)}</strong></div><span className="metric-icon tone-green"><ChartNoAxesCombined size={18} /></span></section>
        <section className="metric-card"><div><p>Cost of goods sold</p><strong>{peso(totalCost)}</strong></div><span className="metric-icon tone-blue">₱</span></section>
        <section className="metric-card"><div><p>Gross profit</p><strong>{peso(totalProfit)}</strong></div><span className="metric-icon tone-gold">↗</span></section>
        <section className="metric-card"><div><p>Profit margin</p><strong>{totalRevenue ? `${(totalProfit / totalRevenue * 100).toFixed(1)}%` : "0.0%"}</strong></div><span className="metric-icon tone-violet">%</span></section>
        <section className="metric-card"><div><p>Stock value · cost</p><strong>{peso(stockCost)}</strong></div></section>
        <section className="metric-card"><div><p>Stock value · retail</p><strong>{peso(stockRetail)}</strong></div></section>
      </div>
      <section className="surface report-panel sales-trend-panel">
        <div className="surface-heading"><div><h2>Sales trend</h2><p>{monthly ? "Revenue by month" : "Revenue by day"} in the selected date range</p></div></div>
        {trend.length ? <svg className="sales-trend-chart" viewBox="0 0 720 230" role="img" aria-label="Sales revenue for selected date range">
          <title>Sales revenue for selected date range</title>
          {[0, 0.5, 1].map((fraction) => {
            const y = chartBottom - fraction * (chartBottom - chartTop);
            return <g key={fraction}><line x1={chartLeft} y1={y} x2={chartRight} y2={y} className="sales-trend-grid" /><text x={chartLeft - 9} y={y + 4} textAnchor="end" className="sales-trend-label">{peso(chartMax * fraction)}</text></g>;
          })}
          <polyline points={chartPoints.map((point) => `${point.x},${point.y}`).join(" ")} className="sales-trend-line" />
          {chartPoints.map((point) => <g key={point.key}><circle cx={point.x} cy={point.y} r="3.5" className="sales-trend-point"><title>{point.label}: {peso(point.revenue)}</title></circle>{chartPoints.length <= 31 || point === chartPoints[0] || point === chartPoints.at(-1) ? <text x={point.x} y="218" textAnchor="middle" className="sales-trend-label">{point.label}</text> : null}</g>)}
        </svg> : <p className="sales-trend-empty">No sales data in this date range.</p>}
      </section>
      <section className="surface report-panel report-table-panel">
        <div className="surface-heading"><div><h2>Sales by product type and category</h2><p>Units, revenue, COGS, profit, and margin for the selected range</p></div></div>
        <div className="table-wrap"><table className="data-table"><thead><tr><th>Product type</th><th>Category</th><th>Units sold</th><th>Gross revenue</th><th>COGS</th><th>Gross profit</th><th>Profit margin</th></tr></thead><tbody>
          {groupedSales.map((row) => <tr key={`${row.productType}-${row.category}`}><td>{row.productType}</td><td>{row.category}</td><td>{row.units}</td><td>{peso(row.revenue)}</td><td>{peso(row.cogs)}</td><td>{peso(row.profit)}</td><td>{row.revenue ? `${(row.profit / row.revenue * 100).toFixed(1)}%` : "0.0%"}</td></tr>)}
          {!groupedSales.length ? <tr><td colSpan="7" className="empty-table">No sales in this date range.</td></tr> : null}
        </tbody></table></div>
      </section>
      <section className="surface report-panel report-table-panel">
        <div className="surface-heading"><div><h2>Variant performance and Min-Max stock valuation</h2><p>Top sellers first; variations without sales are marked slow-moving</p></div></div>
        <div className="table-wrap"><table className="data-table"><thead><tr><th>Product / variation</th><th>SKU</th><th>Units sold</th><th>Current stock</th><th>Value at cost</th><th>Value at retail</th><th>Reorder status</th></tr></thead><tbody>
          {variantPerformance.map((variant) => <tr key={variant.id}><td><strong>{variant.name}</strong><span className="table-secondary">{[variant.storage, variant.color].filter(Boolean).join(" · ") || variant.category}{variant.unitsSold === 0 ? " · Slow-moving" : ""}</span></td><td className="mono-cell">{variant.sku}</td><td>{variant.unitsSold}</td><td>{variant.quantity} <span className="table-secondary">{variant.minStock} min / {variant.maxStock} max</span></td><td>{peso(variant.stockCost)}</td><td>{peso(variant.stockRetail)}</td><td><span className={`status-pill ${variant.reorderStatus === "REORDER" || variant.reorderStatus === "PENDING" ? "status-warning" : variant.reorderStatus === "Healthy" ? "status-good" : "status-neutral"}`}>{variant.reorderStatus}</span></td></tr>)}
          {!variantPerformance.length ? <tr><td colSpan="7" className="empty-table">No variations to report.</td></tr> : null}
        </tbody></table></div>
      </section>
    </main>
  );
}

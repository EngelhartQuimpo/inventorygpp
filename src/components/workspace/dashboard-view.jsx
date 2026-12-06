"use client";

import { Activity, AlertTriangle, Boxes, ChartColumn, CircleDollarSign, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { formatDate, peso } from "../../lib/inventory/demo-data";
import { MetricCard, PageHeader } from "./shared";

function getMonthlySales(sales) {
  const totals = new Map();

  for (const sale of sales) {
    const date = new Date(sale.createdAt);
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    totals.set(key, (totals.get(key) || 0) + sale.quantity * Number(sale.unitPrice));
  }

  if (totals.size === 0) return [];

  const latestMonth = [...totals.keys()].sort().at(-1);
  const [year, month] = latestMonth.split("-").map(Number);
  const buckets = [];

  for (let offset = 11; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(year, month - 1 - offset, 1));
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    buckets.push({
      key,
      label: new Intl.DateTimeFormat("en-PH", { month: "short", year: "numeric", timeZone: "UTC" }).format(date),
      revenue: totals.get(key) || 0,
    });
  }

  return buckets;
}

function getChartMaximum(value) {
  if (value <= 0) return 1;

  const rawStep = value / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const normalizedStep = rawStep / magnitude;
  const niceStep = normalizedStep <= 1 ? 1 : normalizedStep <= 2 ? 2 : normalizedStep <= 5 ? 5 : 10;

  return niceStep * magnitude * 4;
}

export default function DashboardView({ data, role = "admin" }) {
  const { products, sales } = data;
  const revenue = sales.reduce((total, sale) => total + sale.quantity * Number(sale.unitPrice), 0);
  const profit = sales.reduce((total, sale) => total + sale.quantity * (Number(sale.unitPrice) - Number(sale.costPrice)), 0);
  const stock = products.reduce((total, product) => total + product.quantity, 0);
  const lowStock = products.filter((product) => product.quantity <= product.minStock).length;
  const bestsellers = [...products].sort((a, b) => sales.filter((sale) => sale.productId === b.id).reduce((sum, sale) => sum + sale.quantity, 0) - sales.filter((sale) => sale.productId === a.id).reduce((sum, sale) => sum + sale.quantity, 0)).slice(0, 4);
  const monthlySales = getMonthlySales(sales);
  const chartMaximum = getChartMaximum(Math.max(...monthlySales.map((month) => month.revenue), 0));
  const chartPoints = monthlySales.map((month, index) => ({
    ...month,
    x: 20 + (index / Math.max(monthlySales.length - 1, 1)) * 368,
    y: 144 - (month.revenue / chartMaximum) * 128,
  }));
  const linePath = chartPoints.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");
  const areaPath = chartPoints.length ? `${linePath} L ${chartPoints.at(-1).x} 144 L ${chartPoints[0].x} 144 Z` : "";
  const dateLabel = (index) => monthlySales[index]?.label || "";

  return (
    <main className="workspace-content">
      <PageHeader title="Dashboard" subtitle="Overview of your Apple products inventory and sales" />
      <div className="metric-grid dashboard-metrics">
        <MetricCard label="Products" value={products.length} icon={Boxes} tone="blue" />
        <MetricCard label="Total sales" value={sales.length} icon={ShoppingCart} tone="green" />
        <MetricCard label="Revenue" value={peso(revenue)} icon={CircleDollarSign} tone="gold" />
        {role !== "staff" ? <MetricCard label="Gross profit" value={peso(profit)} icon={ChartColumn} tone="violet" /> : null}
        <MetricCard label="Total stock" value={stock} icon={Activity} tone="blue" detail="units" />
        <MetricCard label="Low stock" value={lowStock} icon={AlertTriangle} tone="red" href="/inventory?status=low" />
      </div>

      <div className="dashboard-grid">
        <section className="surface chart-surface">
          <div className="surface-heading"><div><h2>Sales trend</h2><p>Monthly revenue from recorded sales</p></div><span className="period-label">12-MONTH VIEW</span></div>
          <div className="chart-area">
            <div className="chart-y-labels">{[4, 3, 2, 1, 0].map((division) => <span key={division}>{peso(chartMaximum * division / 4)}</span>)}</div>
            <svg className="revenue-chart" viewBox="0 0 400 170" preserveAspectRatio="none" role="img" aria-labelledby="sales-chart-title sales-chart-description">
              <title id="sales-chart-title">Monthly sales revenue</title>
              <desc id="sales-chart-description">Revenue from recorded sales over the 12 months ending with the latest recorded sale.</desc>
              <defs><linearGradient id="revenue-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#0d9b70" stopOpacity=".20" /><stop offset="100%" stopColor="#0d9b70" stopOpacity="0" /></linearGradient></defs>
              {[16, 48, 80, 112, 144].map((y) => <line key={y} x1="0" x2="400" y1={y} y2={y} stroke="#e6eaed" strokeDasharray="2 4" />)}
              {chartPoints.length > 0 ? <>
                <path d={areaPath} fill="url(#revenue-fill)" />
                <path d={linePath} fill="none" stroke="#078b64" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
                {chartPoints.map((point) => <circle key={point.key} cx={point.x} cy={point.y} r="3.5" fill="#078b64" stroke="white" strokeWidth="2"><title>{point.label}: {peso(point.revenue)}</title></circle>)}
              </> : <text x="200" y="82" textAnchor="middle" fill="#79858e" fontSize="11">No sales recorded yet</text>}
            </svg>
            <div className="chart-x-labels"><span>{dateLabel(0)}</span><span>{dateLabel(5)}</span><span>{dateLabel(11)}</span></div>
          </div>
        </section>
        <section className="surface category-surface">
          <div className="surface-heading"><div><h2>Category breakdown</h2><p>Current inventory mix</p></div></div>
          {Object.entries(products.reduce((categories, product) => ({ ...categories, [product.category]: (categories[product.category] || 0) + product.quantity }), {})).map(([category, quantity], index) => {
            const normalizedCategory = category.toLowerCase();
            const logo = normalizedCategory === "android"
              ? "/android-logo.jpg"
              : ["iphone", "ipad", "mac"].includes(normalizedCategory)
                ? "/apple-logo.jpg"
                : null;
            return (
              <div className="category-row" key={category}>
                <span className={`category-glyph category-${index % 3}`}>
                  {logo ? <img src={logo} alt="" /> : <Boxes size={14} />}
                </span>
                <div className="category-info"><strong>{category}</strong><span>{products.filter((product) => product.category === category).length} products · {quantity} units</span></div>
              </div>
            );
          })}
          {products.length === 0 ? <p className="subtle-empty">No categories to show yet.</p> : null}
        </section>
      </div>

      <div className="dashboard-grid lower-dashboard-grid">
        <section className="surface list-surface"><div className="surface-heading"><div><h2>Recent sales</h2><p>Latest completed transactions</p></div><Link href="/sales" className="text-link">All sales</Link></div>
          {sales.slice(0, 4).map((sale) => <div className="compact-row" key={sale.id}><span className="qty-mark">{sale.quantity}×</span><div><strong>{sale.product?.name}</strong><span>{sale.customer || "Walk-in customer"} · {formatDate(sale.createdAt)}</span></div><b>{peso(sale.unitPrice * sale.quantity)}</b></div>)}
          {sales.length === 0 ? <p className="subtle-empty">Sales will appear here once recorded.</p> : null}
        </section>
        <section className="surface list-surface"><div className="surface-heading"><div><h2>Best selling products</h2><p>By units sold</p></div><Link href="/inventory" className="text-link">View inventory</Link></div>
          {bestsellers.map((product) => {
            const sold = sales.filter((sale) => sale.productId === product.id).reduce((sum, sale) => sum + sale.quantity, 0);
            return <div className="compact-row" key={product.id}><span className="product-glyph">{product.imageUrl ? <img src={product.imageUrl} alt="" loading="lazy" /> : <Boxes size={15} />}</span><div><strong>{product.name}</strong><span>{sold} {sold === 1 ? "unit" : "units"} sold</span></div><b>{peso(product.price)}</b></div>;
          })}
        </section>
      </div>
    </main>
  );
}
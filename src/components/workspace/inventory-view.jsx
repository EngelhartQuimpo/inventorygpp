"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Package, Pencil, Plus, Trash2 } from "lucide-react";
import { peso } from "../../lib/inventory/demo-data";
import { deleteProduct } from "../../lib/inventory/actions";
import { Dialog, PageHeader, SearchField, SelectField } from "./shared";

function csvCell(value) {
  const text = String(value ?? "");
  const safe = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export default function InventoryView({ products, role = "staff", title = "Inventory", initialStatus = "active" }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [productType, setProductType] = useState("all");
  const [status, setStatus] = useState(initialStatus);
  const [productToDelete, setProductToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [deletePending, startDelete] = useTransition();
  const router = useRouter();
  const canManage = role === "admin" || role === "manager";
  const categories = [...new Set(products.map((product) => product.category))].sort();
  const productTypes = [...new Set(products.map((product) => product.productType))].sort();
  useEffect(() => setStatus(initialStatus), [initialStatus]);
  const filtered = useMemo(() => products.filter((product) => {
    const matchesQuery = `${product.name} ${product.brand} ${product.sku} ${product.category} ${product.productType} ${product.storage || ""} ${product.color || ""}`.toLowerCase().includes(query.toLowerCase());
    const matchesCategory = category === "all" || product.category === category;
    const matchesType = productType === "all" || product.productType === productType;
    const matchesStatus = status === "all"
      || (status === "active" && product.status === "ACTIVE")
      || (status === "archived" && product.status === "ARCHIVED")
      || (status === "low" && product.status === "ACTIVE" && product.quantity <= product.minStock)
      || (status === "in-stock" && product.status === "ACTIVE" && product.quantity > product.minStock);
    return matchesQuery && matchesCategory && matchesType && matchesStatus;
  }), [products, query, category, productType, status]);

  function confirmDelete() {
    if (!productToDelete) return;
    const formData = new FormData();
    formData.set("productId", productToDelete.productId);
    startDelete(async () => {
      const result = await deleteProduct(formData);
      if (result?.success) {
        setProductToDelete(null);
        setDeleteError("");
        router.refresh();
      } else {
        setDeleteError(result?.error || "Could not delete this product.");
      }
    });
  }

  function exportCsv() {
    const headers = ["Product", "Brand", "Product Type", "Category", "Storage / Size", "Color", "SKU", "Price"];
    if (canManage) headers.push("Cost Price");
    headers.push("Quantity", "Minimum", "Maximum", "Status");
    const rows = [
      headers,
      ...filtered.map((variant) => [
        variant.name, variant.brand, variant.productType, variant.category, variant.storage || "",
        variant.color || "", variant.sku, variant.price,
        ...(canManage ? [variant.costPrice] : []),
        variant.quantity, variant.minStock, variant.maxStock, variant.status,
      ]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "gpp-inventory.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const activeCount = products.filter((product) => product.status === "ACTIVE").length;
  return (
    <main className="workspace-content inventory-page">
      <PageHeader
        title={title}
        subtitle={`${activeCount} active variations tracked`}
        actions={<>
          <button className="button-secondary" type="button" onClick={exportCsv}><Download size={15} /> Export CSV</button>
          {canManage ? <Link href="/products/new" className="button-primary"><Plus size={16} /> Add Product</Link> : null}
        </>}
      />
      <div className="table-toolbar">
        <SearchField value={query} onChange={setQuery} placeholder="Search products, variants, or SKU..." />
        <SelectField value={productType} onChange={setProductType} label="Filter by product type">
          <option value="all">All product types</option>{productTypes.map((item) => <option value={item} key={item}>{item}</option>)}
        </SelectField>
        <SelectField value={category} onChange={setCategory} label="Filter by category">
          <option value="all">All categories</option>{categories.map((item) => <option value={item} key={item}>{item}</option>)}
        </SelectField>
        <SelectField value={status} onChange={setStatus} label="Filter by status">
          <option value="active">Active</option><option value="all">All status</option><option value="archived">Archived</option>
          <option value="low">Below minimum</option><option value="in-stock">Above minimum</option>
        </SelectField>
      </div>
      <div className="table-wrap">
        <table className="data-table inventory-table">
          <thead><tr><th>Product / variation</th><th>SKU</th><th>Product type</th><th>Category</th><th>Price</th><th>Stock level</th><th>Min / Max</th><th>Status</th>{canManage ? <th>Actions</th> : null}</tr></thead>
          <tbody>
            {filtered.map((variant) => {
              const low = variant.status === "ACTIVE" && variant.quantity <= variant.minStock;
              const critical = variant.status === "ACTIVE" && variant.quantity === 0;
              const medium = variant.quantity < variant.maxStock / 2;
              const ratio = Math.max(5, Math.min(100, variant.quantity / Math.max(1, variant.maxStock) * 100));
              const productDotClass = critical
                ? "product-dot product-dot-critical"
                : low
                  ? "product-dot product-dot-low"
                  : variant.status === "ARCHIVED" ? "product-dot product-dot-archived" : "product-dot";
              const stockLabel = variant.status === "ARCHIVED"
                ? "Archived"
                : critical ? "Critical" : low ? "Below Min" : medium ? "Medium" : "Active";
              return (
                <tr key={variant.id}>
                  <td><div className="product-cell">
                    <span className={productDotClass} aria-hidden="true" />
                    <div><strong>{variant.name}</strong><span>{[variant.storage, variant.color].filter(Boolean).join(" · ") || variant.brand}</span></div>
                  </div></td>
                  <td className="mono-cell">{variant.sku}</td>
                  <td>{variant.productType}</td>
                  <td>{variant.category}</td>
                  <td className="price-cell">{peso(variant.price)}</td>
                  <td><div className="stock-cell"><span className={low ? "text-red" : "text-green"}>{variant.quantity} units</span><i><b className={low ? "stock-low" : "stock-ok"} style={{ width: `${ratio}%` }} /></i></div></td>
                  <td>{variant.minStock} — {variant.maxStock}</td>
                  <td><span className={`status-pill ${variant.status === "ARCHIVED" ? "status-neutral" : critical ? "status-danger" : low || medium ? "status-warning" : "status-good"}`}>{stockLabel}</span></td>
                  {canManage ? <td><div className="row-actions">
                    <Link href={`/products/new?edit=${variant.productId}`} className="icon-button" aria-label={`Edit ${variant.name}`} title="Edit product"><Pencil size={15} /></Link>
                    <button className="icon-button" type="button" aria-label={`Delete ${variant.name}`} title="Delete product" onClick={() => { setDeleteError(""); setProductToDelete(variant); }}><Trash2 size={15} /></button>
                  </div></td> : null}
                </tr>
              );
            })}
            {filtered.length === 0 ? <tr><td colSpan={canManage ? 9 : 8} className="empty-table">No variations match these filters.</td></tr> : null}
          </tbody>
        </table>
      </div>
      {productToDelete ? <Dialog title="Delete product?" description={`${productToDelete.name} and its variants will be removed. Historical sales and movements remain as snapshots.`} onClose={() => { if (!deletePending) setProductToDelete(null); }}>
        {deleteError ? <p className="form-error" role="alert">{deleteError}</p> : null}
        <div className="dialog-actions"><button type="button" className="button-secondary" onClick={() => setProductToDelete(null)} disabled={deletePending}>Cancel</button><button type="button" className="button-primary button-danger" onClick={confirmDelete} disabled={deletePending}>{deletePending ? "Deleting..." : "Delete product"}</button></div>
      </Dialog> : null}
    </main>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { AlertTriangle, Download, Package, Pencil, Plus, Trash2 } from "lucide-react";
import { peso } from "../../lib/inventory/demo-data";
import { deleteProduct } from "../../lib/inventory/actions";
import { Dialog, PageHeader, SearchField, SelectField } from "./shared";

export default function InventoryView({ products, title = "Inventory", managementView = false, initialStatus = "all" }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState(initialStatus);
  const [productToDelete, setProductToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [deletePending, startDelete] = useTransition();
  const router = useRouter();
  const categories = [...new Set(products.map((product) => product.category))];
  useEffect(() => setStatus(initialStatus), [initialStatus]);
  const filtered = useMemo(() => products.filter((product) => {
    const matchesQuery = `${product.name} ${product.sku} ${product.category}`.toLowerCase().includes(query.toLowerCase());
    const matchesCategory = category === "all" || product.category === category;
    const matchesStatus = status === "all" || (status === "low" ? product.quantity <= product.minStock : product.quantity > product.minStock);
    return matchesQuery && matchesCategory && matchesStatus;
  }), [products, query, category, status]);

  function confirmDelete() {
    if (!productToDelete) return;
    const formData = new FormData();
    formData.set("productId", productToDelete.id);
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
    const rows = [["Product", "SKU", "Category", "Price", "Quantity", "Minimum", "Maximum"], ...filtered.map((product) => [product.name, product.sku, product.category, product.price, product.quantity, product.minStock, product.maxStock])];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    link.download = "gpp-inventory.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <main className="workspace-content inventory-page">
      <PageHeader title={title} subtitle={managementView ? `${products.length} total products` : `${products.length} products tracked`} actions={managementView ? <Link href="/products/new" className="button-secondary"><Plus size={15} /> Add Product</Link> : <><button className="button-secondary" type="button" onClick={exportCsv}><Download size={15} /> Export CSV</button><Link href="/products/new" className="button-primary"><Plus size={16} /> Add Product</Link></>} />
      <div className="table-toolbar"><SearchField value={query} onChange={setQuery} placeholder={managementView ? "Search by name, SKU, or category..." : "Search products or SKU..."} />{managementView ? null : <><SelectField value={category} onChange={setCategory} label="Filter by category"><option value="all">All categories</option>{categories.map((item) => <option value={item} key={item}>{item}</option>)}</SelectField><SelectField value={status} onChange={setStatus} label="Filter by stock status"><option value="all">All status</option><option value="low">Below minimum</option><option value="active">In stock</option></SelectField></>}</div>
      <div className="table-wrap"><table className={`data-table inventory-table${managementView ? " manage-products-table" : ""}`}><thead><tr>{managementView ? <><th>Product</th><th>Category</th><th>SKU</th><th>Price</th><th>Stock</th><th>Status</th></> : <><th>Product</th><th>SKU</th><th>Category</th><th>Price</th><th>Stock level</th><th>Min / Max</th><th>Status</th></>}<th>Actions</th></tr></thead><tbody>
        {filtered.map((product) => { const low = product.quantity <= product.minStock; const medium = product.quantity < product.maxStock / 2; const ratio = Math.max(5, Math.min(100, product.quantity / Math.max(1, product.maxStock) * 100)); return <tr key={product.id}>{managementView ? <><td><div className="manage-product-cell">{product.imageUrl ? <img src={product.imageUrl} alt="" /> : <span className="manage-product-placeholder"><Package size={15} /></span>}<div><strong>{product.name}</strong><span>{product.model || product.storage || product.category}</span></div></div></td><td>{product.category}</td><td className="mono-cell">{product.sku}</td><td className="price-cell">{peso(product.price)}</td><td>{product.quantity}</td><td><span className={`status-pill ${low ? "status-danger" : medium ? "status-warning" : "status-good"}`}>{low ? "Low Stock" : medium ? "Medium" : "In Stock"}</span></td></> : <><td><div className="product-cell">{low ? <AlertTriangle size={14} className="low-icon" /> : <span className="product-dot" />}<div><strong>{product.name}</strong><span>{product.category}</span></div></div></td><td className="mono-cell">{product.sku}</td><td>{product.category}</td><td className="price-cell">{peso(product.price)}</td><td><div className="stock-cell"><span className={low ? "text-red" : "text-green"}>{product.quantity} units</span><i><b className={low ? "stock-low" : "stock-ok"} style={{ width: `${ratio}%` }} /></i></div></td><td>{product.minStock} — {product.maxStock}</td><td><span className={`status-pill ${low ? "status-warning" : "status-good"}`}>{low ? "Below Min" : "Active"}</span></td></>}<td><div className="row-actions"><Link href={`/products/new?edit=${product.id}`} className="icon-button" aria-label={`Edit ${product.name}`} title="Edit product"><Pencil size={15} /></Link><button className="icon-button" type="button" aria-label={`Delete ${product.name}`} title="Delete product" onClick={() => { setDeleteError(""); setProductToDelete(product); }}><Trash2 size={15} /></button></div></td></tr>; })}
        {filtered.length === 0 ? <tr><td colSpan={managementView ? 7 : 8} className="empty-table">No products match these filters.</td></tr> : null}
      </tbody></table></div>
      {productToDelete ? <Dialog title="Delete product?" description={`${productToDelete.name} will be removed from active inventory. Historical sales and stock movements will remain in the database.`} onClose={() => { if (!deletePending) setProductToDelete(null); }}>
        {deleteError ? <p className="form-error">{deleteError}</p> : null}
        <div className="dialog-actions"><button type="button" className="button-secondary" onClick={() => setProductToDelete(null)} disabled={deletePending}>Cancel</button><button type="button" className="button-primary button-danger" onClick={confirmDelete} disabled={deletePending}>{deletePending ? "Deleting..." : "Delete product"}</button></div>
      </Dialog> : null}
    </main>
  );
}
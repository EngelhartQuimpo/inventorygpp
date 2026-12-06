"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Package, Pencil, Plus, Trash2 } from "lucide-react";
import { peso } from "../../lib/inventory/demo-data";
import { deleteProduct } from "../../lib/inventory/actions";
import { Dialog, PageHeader, SearchField } from "./shared";

export default function ManageProductsView({ products, role = "admin" }) {
  const [query, setQuery] = useState("");
  const [productToDelete, setProductToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [deletePending, startDelete] = useTransition();
  const router = useRouter();
  const filteredProducts = useMemo(() => products.filter((product) =>
    `${product.name} ${product.sku} ${product.category}`.toLowerCase().includes(query.toLowerCase())
  ), [products, query]);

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

  return (
    <main className="workspace-content manage-products-page">
      <PageHeader
        title="Manage Products"
        subtitle={`${products.length} total products`}
        actions={role !== "staff" ? <Link href="/products/new" className="button-primary"><Plus size={15} /> Add Product</Link> : null}
      />
      <div className="table-toolbar">
        <SearchField value={query} onChange={setQuery} placeholder="Search by name, SKU, or category..." />
      </div>
      <div className="table-wrap">
        <table className="data-table manage-products-table">
          <thead>
            <tr><th>Product</th><th>Category</th><th>SKU</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {filteredProducts.map((product) => {
              const lowStock = product.quantity <= product.minStock;
              const mediumStock = product.quantity < product.maxStock / 2;
              return (
                <tr key={product.id}>
                  <td>
                    <div className="manage-product-cell">
                      {product.imageUrl
                        ? <img src={product.imageUrl} alt="" />
                        : <span className="manage-product-placeholder"><Package size={15} /></span>}
                      <div><strong>{product.name}</strong><span>{product.model || product.storage || product.category}</span></div>
                    </div>
                  </td>
                  <td>{product.category}</td>
                  <td className="mono-cell">{product.sku}</td>
                  <td className="price-cell">{peso(product.price)}</td>
                  <td>{product.quantity}</td>
                  <td><span className={`status-pill ${lowStock ? "status-danger" : mediumStock ? "status-warning" : "status-good"}`}>
                    {lowStock ? "Low Stock" : mediumStock ? "Medium" : "In Stock"}
                  </span></td>
                  <td>
                    <div className="row-actions">
                      <Link href={`/products/new?edit=${product.id}`} className="icon-button" aria-label={`Edit ${product.name}`} title="Edit product"><Pencil size={15} /></Link>
                      <button className="icon-button" type="button" aria-label={`Delete ${product.name}`} title="Delete product" onClick={() => { setDeleteError(""); setProductToDelete(product); }}><Trash2 size={15} /></button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filteredProducts.length === 0 ? <tr><td colSpan="7" className="empty-table">No products match your search.</td></tr> : null}
          </tbody>
        </table>
      </div>
      {productToDelete ? (
        <Dialog
          title="Delete product?"
          description={`${productToDelete.name} will be removed from active inventory. Historical sales and stock movements will remain in the database.`}
          onClose={() => { if (!deletePending) setProductToDelete(null); }}
        >
          {deleteError ? <p className="form-error">{deleteError}</p> : null}
          <div className="dialog-actions">
            <button type="button" className="button-secondary" onClick={() => setProductToDelete(null)} disabled={deletePending}>Cancel</button>
            <button type="button" className="button-primary button-danger" onClick={confirmDelete} disabled={deletePending}>{deletePending ? "Deleting..." : "Delete product"}</button>
          </div>
        </Dialog>
      ) : null}
    </main>
  );
}
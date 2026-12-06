"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ImagePlus, Save } from "lucide-react";
import { createProduct, updateProduct } from "../../lib/inventory/actions";
import { PageHeader } from "./shared";
import { UploadButton } from "./uploadthing";

export default function ProductForm({ product, databaseConfigured, uploadConfigured, role = "admin" }) {
  const router = useRouter();
  const isEditing = Boolean(product);
  const [imageUrl, setImageUrl] = useState(product?.imageUrl ?? "");
  const [uploadError, setUploadError] = useState("");
  const [state, action, pending] = useActionState(isEditing ? updateProduct : createProduct, null);
  useEffect(() => { if (state?.success) router.push("/inventory"); }, [state, router]);

  const restricted = role === "staff";
  return <main className="workspace-content form-page"><PageHeader title={isEditing ? "Edit Product" : "Add Product"} subtitle={isEditing ? "Update product details and stock." : "Fill in the product details below"} actions={<Link href="/inventory" className="icon-button" aria-label="Back to inventory"><ArrowLeft size={17} /></Link>} /><form action={action} className="product-form surface">
    {product ? <input type="hidden" name="productId" value={product.id} /> : null}
    <div className="upload-field"><span>Product image</span>{imageUrl ? <img src={imageUrl} alt="Uploaded product" className="product-image-preview" /> : <div className="image-upload"><ImagePlus size={20} /><span>Product photo</span></div>}{uploadConfigured ? <UploadButton endpoint="productImage" onClientUploadComplete={(files) => { setImageUrl(files?.[0]?.ufsUrl || ""); setUploadError(""); }} onUploadError={(error) => setUploadError(error.message)} appearance={{ button: "ut-button", allowedContent: "ut-content" }} /> : <button type="button" className="button-secondary upload-disabled" disabled>Image upload unavailable</button>}<input type="hidden" name="imageUrl" value={imageUrl} /><small>{uploadConfigured ? "JPEG, PNG, or WebP · max 4 MB" : "Add an UploadThing token to enable product image uploads."}</small>{uploadError ? <p className="form-error" role="alert">{uploadError}</p> : null}</div>
    <div className="form-grid"><label>Name *<input name="name" defaultValue={product?.name ?? ""} placeholder="iPhone 15 Pro Max" required /></label><label>Category *<select name="category" defaultValue={product?.category ?? "iPhone"}><option>iPhone</option><option>Android</option><option>iPad</option><option>Mac</option><option>Accessories</option><option>Other</option></select></label><label>Model<input name="model" defaultValue={product?.model ?? ""} placeholder="A3090" /></label><label>Storage<input name="storage" defaultValue={product?.storage ?? ""} placeholder="256GB" /></label><label>Color<input name="color" defaultValue={product?.color ?? ""} placeholder="Space Black" /></label><label>SKU / Serial *<input name="sku" defaultValue={product?.sku ?? ""} placeholder="IPH15PM-256-BLK" required /></label><label>Price *<input name="price" type="number" min="0.01" step="0.01" defaultValue={product?.price ?? ""} placeholder="1199.00" required disabled={restricted} /></label><label>Cost price *<input name="costPrice" type="number" min="0" step="0.01" defaultValue={product?.costPrice ?? ""} placeholder="850.00" required disabled={restricted} /></label><label>Quantity<input name="quantity" type="number" min="0" step="1" defaultValue={product?.quantity ?? 0} required disabled={restricted} /></label><label>Minimum stock<input name="minStock" type="number" min="0" step="1" defaultValue={product?.minStock ?? 5} required disabled={restricted} /></label><label>Maximum stock<input name="maxStock" type="number" min="1" step="1" defaultValue={product?.maxStock ?? 50} required disabled={restricted} /></label></div>
    <label className="description-field">Description<textarea name="description" rows="3" defaultValue={product?.description ?? ""} placeholder="Product details..." /></label>
    {state?.error ? <p className="form-error">{state.error}</p> : null}
    {!databaseConfigured ? <p className="preview-note">Connect Neon to save product records. See SETUP.md for the setup steps.</p> : null}
    <button type="submit" className="button-primary product-submit" disabled={pending || !databaseConfigured}><Save size={16} />{pending ? "Saving product..." : isEditing ? "Save changes" : "Add Product"}</button>
  </form></main>;
}
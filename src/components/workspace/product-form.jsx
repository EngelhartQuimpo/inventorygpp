"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ImagePlus, Plus, Save, X } from "lucide-react";
import { createProduct, updateProduct } from "../../lib/inventory/actions";
import { PageHeader } from "./shared";
import { UploadButton } from "./uploadthing";

function emptyVariant() {
  return {
    sku: "",
    modelCode: "",
    storage: "",
    color: "",
    price: "",
    costPrice: "",
    quantity: 0,
    minStock: 5,
    maxStock: 50,
    status: "ACTIVE",
  };
}

export default function ProductForm({ product, role = "admin", productTypes, categories, databaseConfigured, uploadConfigured }) {
  const router = useRouter();
  const isEditing = Boolean(product);
  const canManageInventory = role === "admin" || role === "manager";
  const [imageUrl, setImageUrl] = useState(product?.imageUrl ?? "");
  const [uploadError, setUploadError] = useState("");
  const [productTypeId, setProductTypeId] = useState(product?.productTypeId ?? productTypes[0]?.id ?? "");
  const [categoryId, setCategoryId] = useState(product?.categoryId ?? "");
  const [variants, setVariants] = useState(
    product?.variants?.length ? product.variants.map((variant) => ({ ...variant })) : [emptyVariant()],
  );
  const [state, action, pending] = useActionState(isEditing ? updateProduct : createProduct, null);
  const visibleCategories = useMemo(
    () => categories.filter((category) => category.productTypeId === productTypeId),
    [categories, productTypeId],
  );

  useEffect(() => { if (state?.success) router.push("/inventory"); }, [state, router]);

  function changeVariant(index, field, value) {
    setVariants((current) => current.map((variant, variantIndex) =>
      variantIndex === index ? { ...variant, [field]: value } : variant,
    ));
  }

  function addVariant() {
    setVariants((current) => [...current, emptyVariant()]);
  }

  function removeNewVariant(index) {
    setVariants((current) => current.filter((variant, variantIndex) => variantIndex !== index));
  }

  return (
    <main className="workspace-content form-page">
      <PageHeader
        title={isEditing ? "Edit Product" : "Add Product"}
        subtitle={isEditing ? "Update product details and variations." : "Create a product and add its available variations."}
        actions={<Link href="/inventory" className="icon-button" aria-label="Back to inventory"><ArrowLeft size={17} /></Link>}
      />
      <form action={action} className="product-form surface">
        {product ? <input type="hidden" name="productId" value={product.id} /> : null}
        <input type="hidden" name="variants" value={JSON.stringify(variants)} />
        <div className="upload-field">
          <span>Product image</span>
          {imageUrl
            ? <img src={imageUrl} alt="Uploaded product" className="product-image-preview" />
            : <div className="image-upload"><ImagePlus size={20} /><span>Product photo</span></div>}
          {uploadConfigured && canManageInventory
            ? <UploadButton endpoint="productImage" onClientUploadComplete={(files) => { setImageUrl(files?.[0]?.ufsUrl || ""); setUploadError(""); }} onUploadError={(error) => setUploadError(error.message)} appearance={{ button: "ut-button", allowedContent: "ut-content" }} />
            : <button type="button" className="button-secondary upload-disabled" disabled>{canManageInventory ? "Image upload unavailable" : "Image upload requires manager access"}</button>}
          <input type="hidden" name="imageUrl" value={imageUrl} />
          <small>{uploadConfigured ? "JPEG, PNG, or WebP · max 4 MB" : "Add an UploadThing token to enable product image uploads."}</small>
          {uploadError ? <p className="form-error" role="alert">{uploadError}</p> : null}
        </div>

        <div className="form-grid">
          <label>Product name *<input name="name" defaultValue={product?.name ?? ""} placeholder="iPhone 15 Pro Max" required maxLength={160} /></label>
          <label>Brand *<input name="brand" defaultValue={product?.brand ?? ""} placeholder="Apple" required maxLength={100} /></label>
          <label>Product type *
            <select
              name="productTypeId"
              value={productTypeId}
              onChange={(event) => {
                const nextTypeId = event.target.value;
                setProductTypeId(nextTypeId);
                setCategoryId(categories.find((category) => category.productTypeId === nextTypeId)?.id ?? "");
              }}
              required
            >
              {productTypes.map((type) => <option value={type.id} key={type.id}>{type.name}</option>)}
            </select>
          </label>
          <label>Category *
            <select name="categoryId" value={categoryId} onChange={(event) => setCategoryId(event.target.value)} required>
              {visibleCategories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}
            </select>
          </label>
        </div>

        <section className="variant-editor" aria-labelledby="variation-heading">
          <div className="variant-editor-heading">
            <div><h2 id="variation-heading">Variations</h2><p>Each variation has its own SKU, price, and stock level.</p></div>
            {canManageInventory ? <button type="button" className="button-secondary" onClick={addVariant}><Plus size={15} /> Add Variation</button> : null}
          </div>
          {role === "staff" ? <p className="preview-note">Staff can edit product details and existing variation descriptions. Price, cost, stock settings, status, new variations, and image uploads require manager access.</p> : null}
          {variants.map((variant, index) => (
            <fieldset className="variant-editor-row" key={variant.id || `new-${index}`}>
              <legend>{variant.id ? `Variation ${index + 1}` : `New variation ${index + 1}`}</legend>
              {variant.id ? <input type="hidden" value={variant.id} readOnly /> : null}
              <div className="form-grid">
                <label>Color<input value={variant.color ?? ""} onChange={(event) => changeVariant(index, "color", event.target.value)} maxLength={100} placeholder="Space Black" /></label>
                <label>Storage / Size<input value={variant.storage ?? ""} onChange={(event) => changeVariant(index, "storage", event.target.value)} maxLength={100} placeholder="256GB" /></label>
                <label>Model code<input value={variant.modelCode ?? ""} onChange={(event) => changeVariant(index, "modelCode", event.target.value)} maxLength={100} placeholder="A3090" /></label>
                <label>SKU / Serial *<input value={variant.sku ?? ""} onChange={(event) => changeVariant(index, "sku", event.target.value)} required minLength={2} maxLength={100} placeholder="IPH15PM-256-BLK" /></label>
                <label>Price *<input type="number" min="0.01" step="0.01" value={variant.price ?? ""} onChange={(event) => changeVariant(index, "price", event.target.value)} required disabled={!canManageInventory} /></label>
                <label>Cost price *<input type="number" min="0" step="0.01" value={variant.costPrice ?? ""} onChange={(event) => changeVariant(index, "costPrice", event.target.value)} required disabled={!canManageInventory} /></label>
                <label>Quantity<input type="number" min="0" step="1" value={variant.quantity ?? 0} onChange={(event) => changeVariant(index, "quantity", event.target.value)} required disabled={!canManageInventory} /></label>
                <label>Minimum stock<input type="number" min="0" step="1" value={variant.minStock ?? 5} onChange={(event) => changeVariant(index, "minStock", event.target.value)} required disabled={!canManageInventory} /></label>
                <label>Maximum stock<input type="number" min="1" step="1" value={variant.maxStock ?? 50} onChange={(event) => changeVariant(index, "maxStock", event.target.value)} required disabled={!canManageInventory} /></label>
                {variant.id ? (
                  <label>Status
                    <select value={variant.status ?? "ACTIVE"} onChange={(event) => changeVariant(index, "status", event.target.value)} disabled={!canManageInventory}>
                      <option value="ACTIVE">Active</option><option value="ARCHIVED">Archived</option>
                    </select>
                  </label>
                ) : null}
              </div>
              {!variant.id && variants.length > 1
                ? <button type="button" className="icon-button variant-remove" aria-label={`Remove new variation ${index + 1}`} onClick={() => removeNewVariant(index)}><X size={15} /></button>
                : null}
            </fieldset>
          ))}
        </section>

        <label className="description-field">Description<textarea name="description" rows="3" defaultValue={product?.description ?? ""} placeholder="Product details..." maxLength={2000} /></label>
        {state?.error ? <p className="form-error" role="alert">{state.error}</p> : null}
        {!databaseConfigured ? <p className="preview-note">Connect Neon to save product records. See SETUP.md for the setup steps.</p> : null}
        <button type="submit" className="button-primary product-submit" disabled={pending || !databaseConfigured || visibleCategories.length === 0}>
          <Save size={16} />{pending ? "Saving product..." : isEditing ? "Save changes" : "Add Product"}
        </button>
      </form>
    </main>
  );
}

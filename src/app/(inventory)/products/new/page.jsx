import ProductForm from "../../../../components/workspace/product-form";
import { forbidden, notFound } from "next/navigation";
import { getProductById, getProductTaxonomy } from "../../../../lib/inventory/data";
import { isUploadThingConfigured } from "../../../../lib/uploadthing/config";
import { isAuthConfigured, requireRoleUser } from "../../../../lib/auth/server";

export default async function NewProductPage({ searchParams }) {
  const params = await searchParams;
  const productId = params.edit;
  const user = isAuthConfigured ? await requireRoleUser(["admin", "manager", "staff"]) : null;
  const role = user?.serverMetadata?.role === "admin" ? "admin" : user?.serverMetadata?.role === "manager" ? "manager" : "staff";
  if (role === "staff" && !productId) forbidden();
  const product = productId
    ? await getProductById(productId, { includeCostPrices: role !== "staff" })
    : null;
  if (productId && !product) notFound();
  const { productTypes, categories } = await getProductTaxonomy();
  return (
    <ProductForm
      product={product}
      role={role}
      productTypes={productTypes}
      categories={categories}
      databaseConfigured={Boolean(process.env.DATABASE_URL)}
      uploadConfigured={isUploadThingConfigured}
    />
  );
}
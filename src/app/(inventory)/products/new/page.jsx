import ProductForm from "../../../../components/workspace/product-form";
import { notFound } from "next/navigation";
import { getProductById } from "../../../../lib/inventory/data";
import { isUploadThingConfigured } from "../../../../lib/uploadthing/config";
import { isAuthConfigured, requireActiveUser } from "../../../../lib/auth/server";
import { redirect } from "next/navigation";

export default async function NewProductPage({ searchParams }) {
  const params = await searchParams;
  const productId = params.edit;
  if (isAuthConfigured) {
    const user = await requireActiveUser();
    if (!productId && user.serverMetadata?.role === "staff") redirect("/inventory");
    var role = user.serverMetadata?.role === "manager" ? "manager" : user.serverMetadata?.role === "admin" ? "admin" : "staff";
  }
  const product = productId ? await getProductById(productId) : null;
  if (productId && !product) notFound();
  return (
    <ProductForm
      product={product}
      databaseConfigured={Boolean(process.env.DATABASE_URL)}
      uploadConfigured={isUploadThingConfigured}
      role={role || "admin"}
    />
  );
}
import { getInventoryData } from "../../../lib/inventory/data";
import ManageProductsView from "../../../components/workspace/manage-products-view";
import { isAuthConfigured, requireRoleUser } from "../../../lib/auth/server";

export const metadata = {
  title: "Manage Products",
};

export default async function ProductsPage() {
  const user = isAuthConfigured ? await requireRoleUser(["admin", "manager", "staff"]) : null;
  const role = user?.serverMetadata?.role === "admin" ? "admin" : user?.serverMetadata?.role === "manager" ? "manager" : "staff";
  const data = await getInventoryData();
  return <ManageProductsView products={data.baseProducts} role={role} />;
}
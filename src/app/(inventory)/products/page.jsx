import { getInventoryData } from "../../../lib/inventory/data";
import ManageProductsView from "../../../components/workspace/manage-products-view";
import { isAuthConfigured, requireActiveUser } from "../../../lib/auth/server";

export const metadata = {
  title: "Manage Products",
};

export default async function ProductsPage() {
  const user = isAuthConfigured ? await requireActiveUser() : null;
  const role = user?.serverMetadata?.role === "manager" ? "manager" : user?.serverMetadata?.role === "admin" ? "admin" : "staff";
  return <ManageProductsView products={(await getInventoryData()).products} role={role} />;
}
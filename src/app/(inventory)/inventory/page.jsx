import { getInventoryData } from "../../../lib/inventory/data";
import InventoryView from "../../../components/workspace/inventory-view";
import { isAuthConfigured, requireActiveUser } from "../../../lib/auth/server";

export default async function InventoryPage({ searchParams }) {
  const { status } = await searchParams;
  const user = isAuthConfigured ? await requireActiveUser() : null;
  const role = user?.serverMetadata?.role === "admin" || user?.serverMetadata?.role === "manager"
    ? user.serverMetadata.role
    : user ? "staff" : "admin";
  return <InventoryView products={(await getInventoryData()).products} role={role} initialStatus={status === "low" ? "low" : "all"} />;
}
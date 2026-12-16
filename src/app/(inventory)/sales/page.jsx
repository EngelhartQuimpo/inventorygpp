import { getInventoryData } from "../../../lib/inventory/data";
import SalesView from "../../../components/workspace/sales-view";
import { isAuthConfigured, requireActiveUser } from "../../../lib/auth/server";

export default async function SalesPage() {
  const user = isAuthConfigured ? await requireActiveUser() : null;
  const role = user?.serverMetadata?.role === "manager" ? "manager" : user?.serverMetadata?.role === "admin" ? "admin" : "staff";
  return <SalesView data={await getInventoryData({ includeCostPrices: role !== "staff" })} role={role} />;
}
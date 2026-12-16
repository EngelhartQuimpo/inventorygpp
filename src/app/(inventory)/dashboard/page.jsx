import { getInventoryData } from "../../../lib/inventory/data";
import { isAuthConfigured, requireDashboardUser } from "../../../lib/auth/server";
import DashboardView from "../../../components/workspace/dashboard-view";

export default async function DashboardPage() {
  const user = isAuthConfigured ? await requireDashboardUser() : null;
  const role = user?.serverMetadata?.role === "manager" ? "manager" : user?.serverMetadata?.role === "admin" ? "admin" : "staff";
  return <DashboardView data={await getInventoryData({ includeCostPrices: role !== "staff" })} role={role} />;
}
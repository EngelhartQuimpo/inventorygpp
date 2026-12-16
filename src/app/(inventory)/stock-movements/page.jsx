import { getInventoryData } from "../../../lib/inventory/data";
import StockMovementsView from "../../../components/workspace/stock-movements-view";
import { isAuthConfigured, requireActiveUser } from "../../../lib/auth/server";

export default async function StockMovementsPage() {
  const user = isAuthConfigured ? await requireActiveUser() : null;
  const role = user?.serverMetadata?.role === "admin" || user?.serverMetadata?.role === "manager"
    ? user.serverMetadata.role
    : user ? "staff" : "admin";
  const data = await getInventoryData({ includeCostPrices: role !== "staff" });
  return <StockMovementsView movements={data.movements} />;
}
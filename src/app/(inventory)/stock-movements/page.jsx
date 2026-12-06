import { getInventoryData } from "../../../lib/inventory/data";
import StockMovementsView from "../../../components/workspace/stock-movements-view";

export default async function StockMovementsPage() {
  return <StockMovementsView movements={(await getInventoryData()).movements} />;
}
import { getInventoryData } from "../../../lib/inventory/data";
import ReorderView from "../../../components/workspace/reorder-view";

export default async function ReorderAlertsPage() {
  return <ReorderView reorders={(await getInventoryData()).reorders} />;
}
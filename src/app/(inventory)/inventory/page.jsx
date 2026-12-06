import { getInventoryData } from "../../../lib/inventory/data";
import InventoryView from "../../../components/workspace/inventory-view";

export default async function InventoryPage({ searchParams }) {
  const { status } = await searchParams;
  return <InventoryView products={(await getInventoryData()).products} initialStatus={status === "low" ? "low" : "all"} />;
}
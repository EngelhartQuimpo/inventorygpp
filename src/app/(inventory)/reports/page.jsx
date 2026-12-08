import { getInventoryData } from "../../../lib/inventory/data";
import ReportsView from "../../../components/workspace/reports-view";
import { isAuthConfigured, requireRoleUser } from "../../../lib/auth/server";

export default async function ReportsPage() {
  if (isAuthConfigured) await requireRoleUser(["admin", "manager"]);
  const data = await getInventoryData();
  return <ReportsView data={data} now={new Date().toISOString()} />;
}
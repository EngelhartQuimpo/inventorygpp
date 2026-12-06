import { getInventoryData } from "../../../lib/inventory/data";
import ReportsView from "../../../components/workspace/reports-view";
import { isAuthConfigured, requireActiveUser } from "../../../lib/auth/server";

export default async function ReportsPage() {
  const user = isAuthConfigured ? await requireActiveUser() : null;
  const role = user?.serverMetadata?.role === "manager" ? "manager" : user?.serverMetadata?.role === "admin" ? "admin" : "staff";
  return <ReportsView data={await getInventoryData()} role={role} />;
}
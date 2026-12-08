import { getInventoryData } from "../../../lib/inventory/data";
import ReorderView from "../../../components/workspace/reorder-view";
import { isAuthConfigured, requireActiveUser } from "../../../lib/auth/server";

export default async function ReorderAlertsPage() {
  const user = isAuthConfigured ? await requireActiveUser() : null;
  const role = user?.serverMetadata?.role === "admin" || user?.serverMetadata?.role === "manager"
    ? user.serverMetadata.role
    : user ? "staff" : "admin";
  return <ReorderView reorders={(await getInventoryData()).reorders} role={role} />;
}
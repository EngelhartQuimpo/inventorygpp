import { isAuthConfigured, requireAdminUser } from "../../../lib/auth/server";
import { getManagedUsers } from "../../../lib/inventory/data";
import UsersView from "../../../components/workspace/users-view";

export default async function UsersPage() {
  if (isAuthConfigured) await requireAdminUser();
  return <UsersView users={await getManagedUsers()} configured={isAuthConfigured} />;
}
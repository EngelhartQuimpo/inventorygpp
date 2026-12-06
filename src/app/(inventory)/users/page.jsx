import { requireActiveUser, isAuthConfigured } from "../../../lib/auth/server";
import { getManagedUsers } from "../../../lib/inventory/data";
import UsersView from "../../../components/workspace/users-view";

export default async function UsersPage() {
  const user = isAuthConfigured ? await requireActiveUser() : { serverMetadata: { role: "admin" } };
  if (user.serverMetadata?.role !== "admin") {
    return <main className="workspace-content"><h1>User Management</h1><p className="page-subtitle">Administrator access is required to manage employee accounts.</p></main>;
  }
  return <UsersView users={await getManagedUsers()} configured={isAuthConfigured} />;
}
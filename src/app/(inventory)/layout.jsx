import { isAuthConfigured, requireActiveUser } from "../../lib/auth/server";
import WorkspaceShell from "../../components/workspace/workspace-shell";
import { getInventoryData } from "../../lib/inventory/data";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function InventoryLayout({ children }) {
  const configured = isAuthConfigured;
  if (!configured && process.env.DATABASE_URL) redirect("/login?setup=auth");
  const user = configured
    ? await requireActiveUser()
    : { id: "preview", displayName: "Demo User", primaryEmail: "demo@gppowers.com", serverMetadata: { role: "admin" } };
  const reorderCount = (await getInventoryData()).reorders.filter((alert) => alert.status === "PENDING").length;

  return (
    <WorkspaceShell
      authConfigured={configured}
      reorderCount={reorderCount}
      user={{
        name: user.displayName || user.primaryEmail || "Team member",
        email: user.primaryEmail || "",
        role: user.serverMetadata?.role === "admin" ? "admin" : user.serverMetadata?.role === "manager" ? "manager" : "staff",
      }}
    >
      {children}
    </WorkspaceShell>
  );
}
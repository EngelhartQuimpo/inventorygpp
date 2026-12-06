import { isAuthConfigured, requireActiveUser } from "../../../lib/auth/server";
import SettingsView from "../../../components/workspace/settings-view";
import { isUploadThingConfigured } from "../../../lib/uploadthing/config";

export default async function SettingsPage() {
  const user = isAuthConfigured ? await requireActiveUser() : { displayName: "Demo User", primaryEmail: "demo@gppowers.com", serverMetadata: { role: "admin" } };
  return <SettingsView
    user={{ name: user.displayName || "Team member", email: user.primaryEmail || "", role: user.serverMetadata?.role || "staff" }}
    authConfigured={isAuthConfigured}
    databaseConfigured={Boolean(process.env.DATABASE_URL)}
    uploadConfigured={isUploadThingConfigured}
  />;
}
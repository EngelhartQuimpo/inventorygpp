import "server-only";
import { HexclaveServerApp } from "@hexclave/next";
import { redirect } from "next/navigation";

const projectId = process.env.NEXT_PUBLIC_HEXCLAVE_PROJECT_ID ?? "";
const serverKey = process.env.HEXCLAVE_SECRET_SERVER_KEY ?? "";
const isValidProjectId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(projectId);
const isRealServerKey = serverKey.length > 0 && !serverKey.startsWith("your-");

export const isAuthConfigured = isValidProjectId && isRealServerKey;
const hasPartialAuthConfig = Boolean(projectId || serverKey);

export const hexclaveServerApp = isAuthConfigured
  ? new HexclaveServerApp({ tokenStore: "nextjs-cookie" })
  : null;

export async function requireActiveUser() {
  if (hasPartialAuthConfig && !isAuthConfigured) {
    throw new Error("Hexclave configuration is incomplete. Set both the project ID and server key.");
  }
  if (!hexclaveServerApp) {
    throw new Error("Authentication is not configured. Follow SETUP.md first.");
  }

  const user = await hexclaveServerApp.getUser();
  if (!user) redirect("/login");
  if (user.serverMetadata?.status === "inactive") redirect("/login?disabled=1");
  return user;
}

export async function requireAdminUser() {
  const user = await requireActiveUser();
  if (user.serverMetadata?.role !== "admin") {
    redirect("/inventory");
  }
  return user;
}

export async function requireDashboardUser() {
  const user = await requireActiveUser();
  return user;
}
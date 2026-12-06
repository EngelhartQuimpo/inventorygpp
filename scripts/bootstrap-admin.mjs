import "dotenv/config";
import { HexclaveServerApp } from "@hexclave/js";

const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
const displayName = process.env.BOOTSTRAP_ADMIN_NAME?.trim() || "System Admin";
const projectId = process.env.NEXT_PUBLIC_HEXCLAVE_PROJECT_ID;
const serverKey = process.env.HEXCLAVE_SECRET_SERVER_KEY;
const isValidProjectId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(projectId ?? "");

if (!isValidProjectId || !serverKey || serverKey.startsWith("your-")) {
  throw new Error("Set the Hexclave project ID and server key before bootstrapping.");
}

if (!email || email.endsWith("@example.com") || !password || password.length < 12 || password === "use-a-unique-password-at-least-12-characters") {
  throw new Error("Set a valid BOOTSTRAP_ADMIN_EMAIL and a BOOTSTRAP_ADMIN_PASSWORD of at least 12 characters.");
}

const app = new HexclaveServerApp({ tokenStore: null });
const existingUsers = await app.listUsers({ query: email, limit: 100 });

if (existingUsers.some((user) => user.primaryEmail?.toLowerCase() === email)) {
  throw new Error("An account with that email already exists. Promote it through the admin interface instead.");
}

const admin = await app.createUser({
  primaryEmail: email,
  primaryEmailVerified: true,
  primaryEmailAuthEnabled: true,
  password,
  displayName,
});
await admin.setServerMetadata({ role: "admin", status: "active" });
await admin.setClientReadOnlyMetadata({ role: "admin", status: "active" });

console.log(`System administrator created: ${email}`);
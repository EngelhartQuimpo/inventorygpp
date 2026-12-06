"use client";

import { HexclaveClientApp, HexclaveProvider } from "@hexclave/next";

const projectId = process.env.NEXT_PUBLIC_HEXCLAVE_PROJECT_ID;
const hasValidProjectId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(projectId ?? "");
const app = hasValidProjectId
  ? new HexclaveClientApp({
      tokenStore: "nextjs-cookie",
      projectId,
      urls: {
        default: { type: "hosted" },
        signIn: { type: "custom", url: "/login", version: 0 },
        home: "/dashboard",
      },
    })
  : null;

export default function AuthProvider({ children }) {
  if (!app) return children;

  return <HexclaveProvider app={app}>{children}</HexclaveProvider>;
}
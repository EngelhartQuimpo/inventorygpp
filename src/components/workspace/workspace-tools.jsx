"use client";

import Link from "next/link";
import { useHexclaveApp } from "@hexclave/next";
import { LogOut } from "lucide-react";

export function SignOutControl({ configured }) {
  return configured ? <ConfiguredSignOut /> : <Link href="/login" className="workspace-utility"><LogOut size={16} /><span>Sign in</span></Link>;
}

function ConfiguredSignOut() {
  const app = useHexclaveApp();
  return <button type="button" className="workspace-utility" onClick={() => app.redirectToSignOut()}><LogOut size={16} /><span>Log out</span></button>;
}
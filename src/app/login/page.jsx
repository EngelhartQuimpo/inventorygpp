"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useHexclaveApp } from "@hexclave/next";
import { ArrowLeft, Eye, EyeOff, LockKeyhole, MailCheck } from "lucide-react";
import { z } from "zod";

const credentialsSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(256),
});

export default function LoginPage() {
  const projectConfigured = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(process.env.NEXT_PUBLIC_HEXCLAVE_PROJECT_ID ?? "");

  return (
    <Suspense fallback={<div className="login-page" />}>
      {projectConfigured ? <ConfiguredLoginPage /> : <LoginContent app={null} configured={false} />}
    </Suspense>
  );
}

function ConfiguredLoginPage() {
  const app = useHexclaveApp();
  return <LoginContent app={app} configured />;
}

function LoginContent({ app, configured }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [resetPending, setResetPending] = useState(false);
  const [resetMessage, setResetMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    if (!app) return;
    const formData = new FormData(event.currentTarget);
    const credentials = credentialsSchema.safeParse({
      email: formData.get("email"),
      password: formData.get("password"),
    });
    if (!credentials.success) {
      setError("Enter a valid work email and password.");
      return;
    }
    setPending(true);
    setError("");
    try {
      const result = await app.signInWithCredential({
        ...credentials.data,
        noRedirect: true,
      });
      if (result.status === "error") {
        setError("That email and password combination could not be verified.");
        return;
      }
      const returnTo = searchParams.get("returnTo");
      const destination = returnTo && returnTo.startsWith("/") && !returnTo.startsWith("//") && !returnTo.includes("\\")
        ? new URL(returnTo, window.location.origin)
        : null;
      router.replace(destination?.origin === window.location.origin
        ? `${destination.pathname}${destination.search}${destination.hash}`
        : "/dashboard");
    } catch {
      setError("Unable to reach the sign-in service. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  async function handlePasswordReset() {
    if (!app) return;
    const email = document.getElementById("email")?.value?.trim();
    if (!email) {
      setError("Enter your work email first so we can send a password reset link.");
      return;
    }
    setResetPending(true);
    setError("");
    const result = await app.sendForgotPasswordEmail(email);
    setResetPending(false);
    setResetMessage(result.status === "success" ? "If an account exists for that email, a reset link will be sent." : "Password reset could not be started. Contact your administrator.");
  }

  return (
    <main className="login-page">
      <div className="login-backdrop" aria-hidden="true" />
      <Link href="/" className="login-back-link"><ArrowLeft size={16} /> Back to GPP Powers Gadgetshop</Link>
      <section className="login-panel">
        <img src="/gpp.png" alt="GPP Powers Gadgetshop" className="login-logo" />
        <p className="login-eyebrow">TEAM ACCESS</p>
        <h1>Welcome back</h1>
        <p className="login-copy">Sign in with the account created for you by your system administrator.</p>
        {!configured ? (
          <div className="setup-notice" role="status">
            Authentication is not connected yet. Add your Hexclave project ID and server key using the steps in SETUP.md.
          </div>
        ) : null}
        {searchParams.has("setup") ? <p className="form-error">Configure Hexclave before accessing your inventory.</p> : null}
        {searchParams.has("disabled") ? <p className="form-error">This account is inactive. Contact your system administrator.</p> : null}
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <form className="login-form" onSubmit={handleSubmit}>
          <label htmlFor="email">Work email</label>
          <input id="email" name="email" type="email" autoComplete="username" placeholder="name@gppowers.com" required disabled={!configured || pending} />
          <div className="login-password-label">
            <label htmlFor="password">Password</label>
            {configured ? <button type="button" onClick={handlePasswordReset} disabled={resetPending}>{resetPending ? "Sending..." : "Forgot password?"}</button> : <span>Forgot password?</span>}
          </div>
          <div className="password-field">
            <input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Enter your password" required disabled={!configured || pending} />
            <button type="button" className="icon-button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((visible) => !visible)}>
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          <button className="login-submit" type="submit" disabled={!configured || pending}>
            <LockKeyhole size={16} /> {pending ? "Signing in..." : "Sign in"}
          </button>
        </form>
        {resetMessage ? <p className="reset-message"><MailCheck size={14} /> {resetMessage}</p> : null}
        <p className="login-footnote">Need access? Ask your system administrator to create your employee account.</p>
      </section>
      <span className="login-caption">GPP POWERS GADGETSHOP <span>·</span> INVENTORY SYSTEM</span>
    </main>
  );
}
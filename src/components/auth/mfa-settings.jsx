"use client";

import { useState } from "react";
import { useHexclaveApp, useUser } from "@hexclave/next";
import { createTOTPKeyURI, verifyTOTP } from "@oslojs/otp";
import * as QRCode from "qrcode";

export default function MfaSettings() {
  const app = useHexclaveApp();
  const user = useUser({ or: "throw" });
  const project = app.useProject();
  const [enabled, setEnabled] = useState(user.isMultiFactorRequired);
  const [secret, setSecret] = useState(null);
  const [qrCode, setQrCode] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function beginSetup() {
    setError("");
    try {
      const newSecret = window.crypto.getRandomValues(new Uint8Array(20));
      const uri = createTOTPKeyURI(project.displayName, user.primaryEmail ?? user.id, newSecret, 30, 6);
      setQrCode(await QRCode.toDataURL(uri));
      setSecret(newSecret);
      setCode("");
    } catch (setupError) {
      console.error("Could not start MFA setup:", setupError);
      setError("Could not prepare an authenticator setup. Try again.");
    }
  }

  async function enableMfa(event) {
    event.preventDefault();
    if (!secret || !/^\d{6}$/.test(code) || !verifyTOTP(secret, 30, 6, code)) {
      setError("Enter the current six-digit code from your authenticator app.");
      return;
    }
    setPending(true);
    setError("");
    try {
      await user.update({ totpMultiFactorSecret: secret });
      setEnabled(true);
      setSecret(null);
      setQrCode("");
      setCode("");
    } catch (updateError) {
      console.error("Could not enable MFA:", updateError);
      setError("Could not enable multi-factor authentication. Try again.");
    } finally {
      setPending(false);
    }
  }

  async function disableMfa() {
    setPending(true);
    setError("");
    try {
      await user.update({ totpMultiFactorSecret: null });
      setEnabled(false);
    } catch (updateError) {
      console.error("Could not disable MFA:", updateError);
      setError("Could not disable multi-factor authentication. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mfa-settings">
      <div className="security-note">
        <strong>{enabled ? "Authenticator verification is enabled" : "Authenticator verification is optional"}</strong>
        <span>Hexclave stores and enforces your TOTP factor; the inventory database never receives the secret. When enabled, sign-in requires a six-digit authenticator code.</span>
      </div>
      {enabled ? (
        <button type="button" className="button-secondary" onClick={disableMfa} disabled={pending}>
          {pending ? "Updating..." : "Disable authenticator"}
        </button>
      ) : secret ? (
        <form className="mfa-setup-form" onSubmit={enableMfa}>
          <p>Scan this QR code with an authenticator app, then verify the current code.</p>
          <img src={qrCode} width="200" height="200" alt="TOTP authenticator setup QR code" />
          <label>Six-digit code<input value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" required /></label>
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          <div className="dialog-actions">
            <button type="button" className="button-secondary" onClick={() => { setSecret(null); setQrCode(""); setCode(""); }} disabled={pending}>Cancel</button>
            <button type="submit" className="button-primary" disabled={pending || code.length !== 6}>{pending ? "Verifying..." : "Enable MFA"}</button>
          </div>
        </form>
      ) : (
        <button type="button" className="button-secondary" onClick={beginSetup}>Set up authenticator</button>
      )}
      {!enabled && !secret && error ? <p className="form-error" role="alert">{error}</p> : null}
    </div>
  );
}

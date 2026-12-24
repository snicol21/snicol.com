"use client";

import { startAuthentication, type PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/browser";
import { useState } from "react";
import { Button } from "./ui/button";

export function LoginPasskey({ nextPath }: { readonly nextPath: string }) {
  const [passkeyError, setPasskeyError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function signInWithPasskey() {
    setPasskeyError(null);
    setBusy(true);
    try {
      const optionsResponse = await fetch("/api/auth/passkey/login/options", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      if (!optionsResponse.ok) {
        setPasskeyError("Passkey sign-in is not available right now.");
        return;
      }
      const options = (await optionsResponse.json()) as PublicKeyCredentialRequestOptionsJSON;
      const assertion = await startAuthentication({ optionsJSON: options });
      const verifyResponse = await fetch("/api/auth/passkey/login/verify", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...assertion, next: nextPath }),
      });
      const payload: unknown = await verifyResponse.json().catch(() => undefined);
      if (
        !verifyResponse.ok ||
        typeof payload !== "object" ||
        payload === null ||
        !("ok" in payload) ||
        payload.ok !== true ||
        !("redirectTo" in payload) ||
        typeof payload.redirectTo !== "string"
      ) {
        setPasskeyError("That passkey could not be verified.");
        return;
      }
      window.location.assign(payload.redirectTo);
    } catch {
      setPasskeyError("Passkey sign-in was cancelled.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-methods grid gap-4">
      <Button type="button" disabled={busy} onClick={() => void signInWithPasskey()}>
        Sign in with passkey
      </Button>
      {passkeyError ? (
        <p role="alert" className="text-sm text-destructive">
          {passkeyError}
        </p>
      ) : null}
    </div>
  );
}

export function LoginTotp({ nextPath }: { readonly nextPath: string }) {
  const [totpOpen, setTotpOpen] = useState(false);
  const [totpError, setTotpError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function signInWithTotp(formData: FormData) {
    setTotpError(null);
    setBusy(true);
    try {
      const code = String(formData.get("totp") ?? "").trim();
      const response = await fetch("/api/auth/totp/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code, next: nextPath }),
      });
      const payload: unknown = await response.json().catch(() => undefined);
      if (
        !response.ok ||
        typeof payload !== "object" ||
        payload === null ||
        !("ok" in payload) ||
        payload.ok !== true ||
        !("redirectTo" in payload) ||
        typeof payload.redirectTo !== "string"
      ) {
        setTotpError("That backup code is not right.");
        return;
      }
      window.location.assign(payload.redirectTo);
    } catch {
      setTotpError("That backup code is not right.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-methods grid gap-4">
      {totpOpen ? (
        <form action={signInWithTotp} className="login-form grid gap-3">
          <label className="grid gap-2 text-sm font-medium text-foreground" htmlFor="totp">
            Backup code
            <input
              id="totp"
              name="totp"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              className="h-11 rounded-md border border-input bg-background px-3 text-base text-foreground outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            />
          </label>
          {totpError ? (
            <p role="alert" className="text-sm text-destructive">
              {totpError}
            </p>
          ) : null}
          <Button type="submit" variant="outline" disabled={busy}>
            Sign in with backup code
          </Button>
        </form>
      ) : (
        <button
          type="button"
          className="justify-self-start text-sm text-muted-foreground underline-offset-4 hover:underline"
          onClick={() => setTotpOpen(true)}
        >
          Use a backup code
        </button>
      )}
    </div>
  );
}

"use client";

import { startRegistration, type PublicKeyCredentialCreationOptionsJSON } from "@simplewebauthn/browser";
import { useState } from "react";
import { copyText } from "../copy-text";
import { Button } from "./ui/button";
import { Card, CardContent } from "./ui/card";

export type SecurityPasskey = {
  readonly id: string;
  readonly label: string;
  readonly createdAt: string;
  readonly lastUsedAt: string | null;
};

export type SecuritySession = {
  readonly id: string;
  readonly createdAt: string;
  readonly lastSeenAt: string;
  readonly userAgent: string | null;
  readonly current: boolean;
};

export type SecurityPanelProps = {
  readonly passkeys: readonly SecurityPasskey[];
  readonly totp: { readonly id: string; readonly createdAt: string } | undefined;
  readonly sessions: readonly SecuritySession[];
};

function formatWhen(value: string | null): string {
  if (!value) return "Never";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
}

export function SecurityPanel({ passkeys, totp, sessions }: SecurityPanelProps) {
  const [message, setMessage] = useState<string | null>(null);
  const [setup, setSetup] = useState<{ secret: string; uri: string } | undefined>();
  const [busy, setBusy] = useState(false);

  async function refresh() {
    window.location.reload();
  }

  async function addPasskey() {
    setMessage(null);
    setBusy(true);
    try {
      const optionsResponse = await fetch("/api/auth/passkey/register/options", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      if (optionsResponse.status === 401) {
        window.location.assign("/login?next=%2Faccount%2Fsecurity");
        return;
      }
      if (!optionsResponse.ok) {
        setMessage("A passkey could not be added right now.");
        return;
      }
      const options = (await optionsResponse.json()) as PublicKeyCredentialCreationOptionsJSON;
      const attestation = await startRegistration({ optionsJSON: options });
      const verifyResponse = await fetch("/api/auth/passkey/register/verify", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...attestation, label: "Passkey" }),
      });
      if (!verifyResponse.ok) {
        setMessage("That passkey could not be saved.");
        return;
      }
      await refresh();
    } catch {
      setMessage("Passkey registration was cancelled.");
    } finally {
      setBusy(false);
    }
  }

  async function removeCredential(id: string) {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/auth/credentials/${id}`, { method: "DELETE", credentials: "same-origin" });
      if (!response.ok) {
        setMessage("That credential could not be removed.");
        return;
      }
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function startTotp() {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/auth/totp/setup", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      const payload: unknown = await response.json().catch(() => undefined);
      if (
        !response.ok ||
        typeof payload !== "object" ||
        payload === null ||
        !("secret" in payload) ||
        typeof payload.secret !== "string" ||
        !("uri" in payload) ||
        typeof payload.uri !== "string"
      ) {
        setMessage("Authenticator setup could not start.");
        return;
      }
      setSetup({ secret: payload.secret, uri: payload.uri });
    } finally {
      setBusy(false);
    }
  }

  async function confirmTotp(formData: FormData) {
    setBusy(true);
    setMessage(null);
    try {
      const code = String(formData.get("code") ?? "").trim();
      const response = await fetch("/api/auth/totp/verify", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code }),
      });
      if (!response.ok) {
        setMessage("That confirmation code is not right.");
        return;
      }
      setSetup(undefined);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function revokeOthers() {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/auth/sessions/revoke-others", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      if (!response.ok) {
        setMessage("Other sessions could not be signed out.");
        return;
      }
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid w-full max-w-xl gap-6">
      {message ? (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      ) : null}
      <Card>
        <CardContent className="grid gap-4">
          <h2 className="text-lg font-medium text-foreground">Passkeys</h2>
          {passkeys.length === 0 ? <p className="text-sm text-muted-foreground">No passkeys enrolled yet.</p> : null}
          <ul className="grid gap-3">
            {passkeys.map((passkey) => (
              <li key={passkey.id} className="grid gap-1 text-sm">
                <p className="font-medium text-foreground">{passkey.label}</p>
                <p className="text-muted-foreground">Added {formatWhen(passkey.createdAt)}</p>
                <p className="text-muted-foreground">Last used {formatWhen(passkey.lastUsedAt)}</p>
                <Button type="button" variant="outline" disabled={busy} onClick={() => void removeCredential(passkey.id)}>
                  Remove
                </Button>
              </li>
            ))}
          </ul>
          <Button type="button" disabled={busy} onClick={() => void addPasskey()}>
            Add a passkey
          </Button>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="grid gap-4">
          <h2 className="text-lg font-medium text-foreground">Authenticator app</h2>
          {totp ? (
            <>
              <p className="text-sm text-muted-foreground">A backup code from an authenticator app is enrolled.</p>
              <Button type="button" variant="outline" disabled={busy} onClick={() => void removeCredential(totp.id)}>
                Remove authenticator
              </Button>
            </>
          ) : setup ? (
            <div className="grid gap-3">
              <p className="text-sm text-muted-foreground">
                Add this setup key to an authenticator app, then enter the 6-digit code.
              </p>
              <p className="break-all font-mono text-sm text-foreground">{setup.secret}</p>
              <p className="break-all text-sm text-muted-foreground">{setup.uri}</p>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  void copyText(setup.secret);
                }}
              >
                Copy setup key
              </Button>
              <form action={confirmTotp} className="login-form grid gap-3">
                <label className="grid gap-2 text-sm font-medium text-foreground" htmlFor="totp-confirm">
                  Confirmation code
                  <input
                    id="totp-confirm"
                    name="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    className="h-10 rounded-md border border-input bg-background px-3 text-base text-foreground outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  />
                </label>
                <Button type="submit" disabled={busy}>
                  Confirm authenticator
                </Button>
              </form>
            </div>
          ) : (
            <Button type="button" disabled={busy} onClick={() => void startTotp()}>
              Enroll authenticator
            </Button>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardContent className="grid gap-4">
          <h2 className="text-lg font-medium text-foreground">Sessions</h2>
          {sessions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No other saved sessions are listed for this sign-in.</p>
          ) : (
            <ul className="grid gap-3">
              {sessions.map((session) => (
                <li key={session.id} className="text-sm">
                  <p className="font-medium text-foreground">{session.current ? "This session" : "Signed-in session"}</p>
                  <p className="text-muted-foreground">Last seen {formatWhen(session.lastSeenAt)}</p>
                </li>
              ))}
            </ul>
          )}
          <Button type="button" variant="outline" disabled={busy} onClick={() => void revokeOthers()}>
            Sign out other sessions
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

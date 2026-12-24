"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card, CardContent } from "./ui/card";

const grantOptions = [
  { id: "notes", label: "Notes" },
  { id: "journal", label: "Journal" },
  { id: "cms", label: "CMS" },
] as const;

type AdminUser = {
  readonly id: string;
  readonly display_name: string;
  readonly email: string;
  readonly role: "owner" | "member";
  readonly active: boolean;
  readonly created_at: string;
  readonly grants: readonly string[];
  readonly session_count: number;
  readonly passkey_count: number;
  readonly totp_count: number;
};

function isAdminUser(value: unknown): value is AdminUser {
  if (typeof value !== "object" || value === null) return false;
  return (
    "id" in value &&
    typeof value.id === "string" &&
    "email" in value &&
    typeof value.email === "string" &&
    "display_name" in value &&
    typeof value.display_name === "string"
  );
}

async function readUsers(): Promise<AdminUser[]> {
  const response = await fetch("/api/admin/users", { credentials: "same-origin", cache: "no-store" });
  if (!response.ok) throw new Error("list");
  const payload: unknown = await response.json();
  if (typeof payload !== "object" || payload === null || !("users" in payload) || !Array.isArray(payload.users)) {
    throw new Error("list");
  }
  return payload.users.filter(isAdminUser);
}

export function AdminPanel({ currentUserId }: { readonly currentUserId?: string }) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    setUsers(await readUsers());
  }

  useEffect(() => {
    void refresh().catch(() => setError("People could not be loaded."));
  }, []);

  async function patchUser(id: string, body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/users/${id}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (response.status === 409) {
        setError("That email is already in use.");
        return;
      }
      if (response.status === 400) {
        setError("That email is not valid.");
        return;
      }
      if (!response.ok) {
        setError("That change could not be saved.");
        return;
      }
      await refresh();
    } catch {
      setError("That change could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function revokeSessions(id: string) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/users/${id}/revoke-sessions`, {
        method: "POST",
        credentials: "same-origin",
      });
      if (!response.ok) {
        setError("Sessions could not be revoked.");
        return;
      }
      await refresh();
    } catch {
      setError("Sessions could not be revoked.");
    } finally {
      setBusy(false);
    }
  }

  async function addPerson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const grants = grantOptions.filter((option) => data.get(option.id) === "on").map((option) => option.id);
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          display_name: String(data.get("display_name") ?? ""),
          email: String(data.get("email") ?? ""),
          password: String(data.get("password") ?? ""),
          grants,
        }),
      });
      if (response.status === 409) {
        setError("That email is already in use.");
        return;
      }
      if (response.status === 400) {
        setError("That email or name is not valid.");
        return;
      }
      if (!response.ok) {
        setError("That person could not be added.");
        return;
      }
      form.reset();
      await refresh();
    } catch {
      setError("That person could not be added.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-people grid gap-6">
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <div className="admin-user-list grid gap-4">
        {users.map((user) => {
          const self = user.id === currentUserId || user.role === "owner";
          return (
            <div key={user.id}>
              <Card>
                <CardContent className="grid gap-4">
                  <div className="admin-user-head flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-medium">{user.display_name}</h2>
                    <Badge variant="secondary">{user.role === "owner" ? "Owner" : "Member"}</Badge>
                    <Badge variant={user.active ? "outline" : "destructive"}>{user.active ? "Active" : "Disabled"}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {user.email}
                    {` · ${user.passkey_count} passkeys · ${user.totp_count} authenticator · ${user.session_count} sessions`}
                  </p>
                  <form
                    key={`${user.id}-${user.email}`}
                    className="admin-email-form grid gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const email = String(new FormData(event.currentTarget).get("email") ?? "");
                      void patchUser(user.id, { email });
                    }}
                  >
                    <label className="grid gap-2 text-sm font-medium" htmlFor={`admin-email-${user.id}`}>
                      Email
                      <input
                        id={`admin-email-${user.id}`}
                        name="email"
                        type="email"
                        defaultValue={user.email}
                        required
                        className="h-11 rounded-md border border-input bg-background px-3 text-base"
                      />
                    </label>
                    <Button type="submit" variant="outline" disabled={busy}>
                      Save email
                    </Button>
                  </form>
                  {user.role === "member" ? (
                    <fieldset className="admin-grants flex flex-wrap gap-3">
                      <legend className="sr-only">Section access for {user.display_name}</legend>
                      {grantOptions.map((option) => (
                        <label key={option.id} className="admin-grant inline-flex min-h-11 items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={user.grants.includes(option.id)}
                            disabled={busy}
                            onChange={(event) => {
                              const next = event.currentTarget.checked
                                ? [...user.grants.filter((grant) => grant !== "admin"), option.id]
                                : user.grants.filter((grant) => grant !== option.id && grant !== "admin");
                              void patchUser(user.id, { grants: next });
                            }}
                          />
                          {option.label}
                        </label>
                      ))}
                    </fieldset>
                  ) : (
                    <p className="text-sm text-muted-foreground">Owner access covers every section.</p>
                  )}
                  <div className="admin-user-actions flex flex-wrap gap-2">
                    <Button type="button" variant="outline" disabled={busy} onClick={() => void revokeSessions(user.id)}>
                      Revoke sessions
                    </Button>
                    {user.role === "member" ? (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={busy || (self && user.active)}
                        onClick={() => void patchUser(user.id, { active: !user.active })}
                      >
                        {user.active ? "Disable" : "Enable"}
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            </div>
          );
        })}
      </div>
      <Card>
        <CardContent>
          <form className="admin-add-form grid gap-4" onSubmit={(event) => void addPerson(event)}>
            <h2 className="text-lg font-medium">Add person</h2>
            <label className="grid gap-2 text-sm font-medium" htmlFor="admin-display-name">
              Display name
              <input
                id="admin-display-name"
                name="display_name"
                required
                className="h-11 rounded-md border border-input bg-background px-3 text-base"
              />
            </label>
            <label className="grid gap-2 text-sm font-medium" htmlFor="admin-email">
              Email
              <input
                id="admin-email"
                name="email"
                type="email"
                required
                autoComplete="off"
                className="h-11 rounded-md border border-input bg-background px-3 text-base"
              />
            </label>
            <label className="grid gap-2 text-sm font-medium" htmlFor="admin-password">
              Temporary password
              <input
                id="admin-password"
                name="password"
                type="password"
                autoComplete="new-password"
                className="h-11 rounded-md border border-input bg-background px-3 text-base"
              />
            </label>
            <fieldset className="flex flex-wrap gap-3">
              <legend className="text-sm font-medium">Initial sections</legend>
              {grantOptions.map((option) => (
                <label key={option.id} className="admin-grant inline-flex min-h-11 items-center gap-2 text-sm">
                  <input type="checkbox" name={option.id} />
                  {option.label}
                </label>
              ))}
            </fieldset>
            <Button type="submit" disabled={busy}>
              Add person
            </Button>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}

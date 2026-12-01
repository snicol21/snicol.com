"use client";

import { useField } from "@payloadcms/ui";

export function ApiKeyRevokeField() {
  const { setValue, value } = useField<boolean>({ path: "revoked" });
  const revoked = value === true;
  return (
    <button
      className="snicol-cms-api-key-revoke"
      type="button"
      aria-pressed={revoked}
      disabled={revoked}
      onClick={() => setValue(true)}
    >
      {revoked ? "Revoked" : "Revoke"}
    </button>
  );
}

export function ApiKeyStatusCell({ cellData }: { readonly cellData?: boolean | null }) {
  const revoked = cellData === true;
  return <span className={revoked ? "snicol-cms-api-key-status snicol-cms-api-key-status--revoked" : "snicol-cms-api-key-status"}>{revoked ? "Revoked" : "Active"}</span>;
}

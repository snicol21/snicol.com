"use client";

import { useId } from "react";
import { useField } from "@payloadcms/ui";

export function ApiKeyRevokeField() {
  const { setValue, value } = useField<boolean>({ path: "revoked" });
  const revoked = value === true;
  const labelId = useId();
  const noteId = useId();
  return (
    <div className="snicol-cms-api-key-revoke-field" role="group" aria-labelledby={labelId}>
      <p className="snicol-cms-api-key-label" id={labelId}>
        Status
      </p>
      <div className="snicol-cms-api-key-revoke-row">
        <button
          className="snicol-cms-api-key-revoke"
          type="button"
          aria-describedby={noteId}
          aria-pressed={revoked}
          disabled={revoked}
          onClick={() => setValue(true)}
        >
          {revoked ? "Revoked" : "Revoke"}
        </button>
        <p className="snicol-cms-api-key-revoke-note" id={noteId}>
          You cannot undo a revoke.
        </p>
      </div>
    </div>
  );
}

export function ApiKeyStatusCell({ cellData }: { readonly cellData?: boolean | null }) {
  const revoked = cellData === true;
  return <span className={revoked ? "snicol-cms-api-key-status snicol-cms-api-key-status--revoked" : "snicol-cms-api-key-status"}>{revoked ? "Revoked" : "Active"}</span>;
}

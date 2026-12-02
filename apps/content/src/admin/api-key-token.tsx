"use client";

import { useDocumentEvents, useDocumentInfo, useField } from "@payloadcms/ui";
import { useEffect, useState } from "react";
import { apiKeyFromSave, apiKeySessionKey, copyApiKey, shownApiKey } from "./shown-api-key";

function storedToken(id: number | string | undefined): string | null {
  if (id === undefined || typeof window === "undefined") return null;
  return window.sessionStorage.getItem(apiKeySessionKey(id));
}

export function ApiKeyTokenField() {
  const { value } = useField<string>({ path: "token" });
  const { id } = useDocumentInfo();
  const { mostRecentUpdate } = useDocumentEvents();
  const fromSave = apiKeyFromSave({ documentId: id, update: mostRecentUpdate });
  const [held, setHeld] = useState<string | null>(() => shownApiKey(value, storedToken(id)));
  const visible = shownApiKey(value, fromSave) ?? held;
  const [copied, setCopied] = useState(false);
  if (visible && visible !== held) setHeld(visible);

  useEffect(() => {
    if (!visible || id === undefined) return;
    window.sessionStorage.removeItem(apiKeySessionKey(id));
  }, [id, visible]);

  if (!visible) {
    if (id !== undefined) return null;
    return <p className="snicol-cms-api-key-pending">Save to create the key. The key is shown once, after you save.</p>;
  }

  return (
    <div className="snicol-cms-api-key-shown">
      <p className="snicol-cms-api-key-warning" role="status">
        Copy the key now. This page shows it once.
      </p>
      <p className="snicol-cms-api-key-value" data-snicol-api-key="">
        {visible}
      </p>
      <button
        className="snicol-cms-api-key-copy"
        type="button"
        onClick={() => {
          void copyApiKey(visible).then((copiedKey) => {
            if (copiedKey) setCopied(true);
          });
        }}
      >
        {copied ? "Copied" : "Copy API key"}
      </button>
    </div>
  );
}

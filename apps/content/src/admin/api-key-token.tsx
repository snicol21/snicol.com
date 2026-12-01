"use client";

import { useDocumentInfo, useField } from "@payloadcms/ui";
import { useEffect, useState } from "react";
import { apiKeySessionKey, shownApiKey } from "./shown-api-key";

function storedToken(id: number | string | undefined): string | null {
  if (id === undefined || typeof window === "undefined") return null;
  return window.sessionStorage.getItem(apiKeySessionKey(id));
}

export function ApiKeyTokenField() {
  const { value } = useField<string>({ path: "token" });
  const { id } = useDocumentInfo();
  const [shown, setShown] = useState<string | null>(() => shownApiKey(value, storedToken(id)));
  const visible = shownApiKey(value, shown);
  if (visible !== shown) setShown(visible);

  useEffect(() => {
    if (!visible || id === undefined) return;
    window.sessionStorage.setItem(apiKeySessionKey(id), visible);
  }, [id, visible]);

  if (!visible) {
    return <p>Save the key. The secret is shown once, in this browser tab.</p>;
  }
  return (
    <label>
      Copy this key now. It is not stored on the server.
      <input readOnly spellCheck={false} value={visible} />
    </label>
  );
}

"use client";

import { copyText } from "@snicol/ui/copy-text";
import { useEffect, useState } from "react";

export function CopyCode({ className, text }: { readonly className: string; readonly text: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  return (
    <button
      type="button"
      className={className}
      data-cli-copy=""
      aria-label={copied ? "Copied" : "Copy code"}
      onClick={() => {
        void copyText(text).then(
          (ok) => setCopied(ok),
          () => setCopied(false),
        );
      }}
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

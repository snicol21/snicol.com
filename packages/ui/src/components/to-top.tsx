"use client";

import { useEffect } from "react";
import { bindToTop } from "../to-top";

export function ToTop({
  onBack,
  backHref = "/",
  showTop = true,
}: {
  readonly onBack?: (event: { preventDefault(): void }) => void;
  readonly backHref?: string;
  readonly showTop?: boolean;
}) {
  useEffect(() => bindToTop(document), []);

  return (
    <div className="to-top-rail">
      <div className="site-frame">
        {onBack ? (
          <a aria-label="Back" className="to-back" data-no-pending href={backHref} onClick={onBack}>
            <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
              <path
                d="M19 12H5M10.5 17.5 5 12l5.5-5.5"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.5"
              />
            </svg>
          </a>
        ) : null}
        {showTop ? (
          <a aria-label="Back to top" className="to-top" href="#top">
            <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
              <path
                d="M12 19V5M6.5 10.5 12 5l5.5 5.5"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.5"
              />
            </svg>
          </a>
        ) : null}
      </div>
    </div>
  );
}

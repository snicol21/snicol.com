"use client";

import { useEffect, type KeyboardEvent } from "react";
import { bindToTop, cornerBackClickAction, cornerBackKeyAction } from "../to-top";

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
          <a
            aria-label="Back"
            className="to-back"
            data-no-pending
            href={backHref}
            onClick={(event) => {
              if (cornerBackClickAction(event) === "scroll") {
                event.preventDefault();
                return;
              }
              onBack(event);
            }}
            onKeyDown={(event: KeyboardEvent<HTMLAnchorElement>) => {
              if (cornerBackKeyAction(event, "down") === "prevent") event.preventDefault();
            }}
            onKeyUp={(event: KeyboardEvent<HTMLAnchorElement>) => {
              const action = cornerBackKeyAction(event, "up");
              if (action === "ignore") return;
              event.preventDefault();
              if (action === "activate") onBack(event);
            }}
          >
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

"use client";

import { useEffect } from "react";
import { bindToTop } from "../to-top";

export function ToTop() {
  useEffect(() => bindToTop(document), []);

  return (
    <div className="to-top-rail">
      <div className="site-frame">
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
      </div>
    </div>
  );
}

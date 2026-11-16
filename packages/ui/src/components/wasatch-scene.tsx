import * as React from "react";

export function WasatchScene() {
  return (
    <svg aria-hidden="true" className="wasatch-svg" focusable="false" viewBox="0 0 640 400">
      <rect className="wasatch-sky" width="640" height="400" />
      <g className="wasatch-celestial" data-body="sun">
        <circle cx="108" cy="78" r="26" />
      </g>
      <g className="wasatch-celestial" data-body="moon">
        <path d="M96 78c0-18 16-32 32-30-10 7-16 17-16 30s6 23 16 30c-16 2-32-12-32-30z" />
        <circle className="wasatch-star" cx="196" cy="52" r="1.6" />
        <circle className="wasatch-star" cx="234" cy="86" r="1.15" />
        <circle className="wasatch-star" cx="172" cy="104" r="1.05" />
        <circle className="wasatch-star" cx="262" cy="44" r="0.9" />
      </g>
      <path
        className="wasatch-far"
        d="M0 300C50 292 80 260 120 250c50-12 80-30 130-36 60-8 90 16 150 8 60-8 90-32 140-24 40 6 70 32 100 42v160H0Z"
      />
      <path
        className="wasatch-near"
        d="M0 340C30 334 48 308 72 298c24-10 36-38 60-62 12-16 24-8 36 12 14 24 26 34 44 22 20-14 34-52 58-86 12-16 26-8 38 10 16 24 28 50 48 36 22-16 36-62 62-98 14-18 30-12 42 10 18 32 28 64 48 52 20-12 28-34 48-48 18-12 30 2 42 22 18 28 30 56 42 86v76H0Z"
      />
      <path
        className="wasatch-valley"
        d="M0 352c80-14 150-6 228-14 84-8 156 10 240 0 70-8 120 4 172-6v68H0Z"
      />
      <g transform="translate(468 132)">
        <g className="wasatch-skier">
          <circle cx="0" cy="-12" r="3" />
          <path d="M0-9v9M0-5 6-2.2M-.4 1-5.4 9M.4 1.2 5.2 9.4" />
          <path d="M-11 10.2 12 7.2" />
        </g>
      </g>
    </svg>
  );
}

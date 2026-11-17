import type { ReactNode } from "react";

type Place = "sky" | "ground";

function Stars({ points }: { points: readonly (readonly [number, number, number])[] }) {
  return (
    <g className="site-backdrop-stars">
      {points.map(([cx, cy, r]) => (
        <circle className="site-backdrop-star" cx={cx} cy={cy} key={`${cx}-${cy}`} r={r} />
      ))}
    </g>
  );
}

function Sun({ id, cx, cy, r }: { id: string; cx: number; cy: number; r: number }) {
  return (
    <>
      <defs>
        <radialGradient id={id}>
          <stop className="site-backdrop-glow-stop" offset="0%" stopOpacity="0.95" />
          <stop className="site-backdrop-glow-stop" offset="36%" stopOpacity="0.32" />
          <stop className="site-backdrop-glow-stop" offset="100%" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} fill={`url(#${id})`} r={r * 2.6} />
      <circle className="site-backdrop-sun" cx={cx} cy={cy} r={r} />
    </>
  );
}

function SceneFrame({ edge, children }: { edge: "top" | "bottom"; children: ReactNode }) {
  return (
    <div className="site-backdrop-edge" data-edge={edge}>
      <svg
        className="site-backdrop-svg"
        focusable="false"
        preserveAspectRatio={edge === "top" ? "xMidYMin meet" : "xMidYMax meet"}
        viewBox={edge === "top" ? "0 0 1200 240" : "0 -64 1200 244"}
      >
        {children}
      </svg>
    </div>
  );
}

function Ridges({ place }: { place: Place }) {
  if (place === "ground") {
    return (
      <SceneFrame edge="bottom">
        <path
          className="site-backdrop-peak"
          d="M0 56 L24 18 L46 40 L88 -44 L112 -12 L148 -36 L186 10 L240 36 L290 48 L338 -24 L366 2 L412 -46 L448 -16 L486 -38 L534 -48 L572 -20 L620 -42 L668 -4 L724 -46 L768 -22 L820 -40 L878 -8 L934 -44 L980 -18 L1036 -38 L1092 -10 L1148 -34 L1200 8 V150 H0 Z"
        />
        <g className="site-backdrop-snow">
          <path d="M74 -15 L88 -44 L96 -33 Z" />
          <path d="M396 -30 L412 -46 L424 -36 Z" />
          <path d="M518 -45 L534 -48 L547 -38 Z" />
          <path d="M604 -35 L620 -42 L636 -29 Z" />
          <path d="M705 -32 L724 -46 L739 -38 Z" />
          <path d="M802 -34 L820 -40 L840 -29 Z" />
          <path d="M915 -32 L934 -44 L950 -35 Z" />
        </g>
        <path
          className="site-backdrop-far"
          d="M0 78C110 78 160 36 270 46C390 58 440 22 560 34C690 48 750 18 880 32C1000 46 1080 28 1200 40V180H0Z"
        />
        <path
          className="site-backdrop-mid"
          d="M0 108C140 108 210 72 340 84C490 98 560 58 720 74C880 90 960 62 1100 78C1160 86 1184 96 1200 92V180H0Z"
        />
        <g className="site-backdrop-cactus">
          <rect x="908" y="48" width="34" height="82" />
          <circle cx="925" cy="48" r="17" />
          <rect x="878" y="100" width="30" height="20" />
          <rect x="878" y="62" width="20" height="48" />
          <circle cx="888" cy="62" r="10" />
          <circle cx="888" cy="110" r="10" />
          <rect x="942" y="68" width="30" height="20" />
          <rect x="952" y="58" width="20" height="30" />
          <circle cx="962" cy="58" r="10" />
          <circle cx="962" cy="78" r="10" />
        </g>
        <path
          className="site-backdrop-near"
          d="M0 142C160 142 240 112 390 122C560 134 660 100 840 116C1000 130 1100 114 1200 122V180H0Z"
        />
      </SceneFrame>
    );
  }

  return (
    <SceneFrame edge="top">
      <Stars
        points={[
          [96, 46, 1.3],
          [168, 28, 1.6],
          [700, 22, 1.2],
          [940, 40, 1.5],
          [1180, 34, 1.1],
        ]}
      />
      <path
        className="site-backdrop-peak"
        d="M0 150 L22 112 L48 78 L70 98 L108 36 L136 18 L162 64 L188 128 L214 146 L332 140 L358 86 L384 108 L422 24 L454 62 L492 40 L528 12 L566 50 L598 22 L640 76 L682 16 L718 48 L756 28 L802 10 L838 44 L876 20 L922 68 L968 18 L1008 46 L1048 12 L1088 38 L1132 18 L1168 52 L1200 88 V190 H0 Z"
      />
      <g className="site-backdrop-snow">
        <path d="M126 24 L136 18 L145 34 Z" />
        <path d="M516 22 L528 12 L541 25 Z" />
        <path d="M668 36 L682 16 L694 27 Z" />
        <path d="M786 16 L802 10 L814 22 Z" />
        <path d="M952 35 L968 18 L982 28 Z" />
        <path d="M1034 24 L1048 12 L1062 21 Z" />
        <path d="M1117 25 L1132 18 L1144 30 Z" />
      </g>
      <Sun cx={250} cy={72} id="site-backdrop-glow" r={28} />
      <path
        className="site-backdrop-far"
        d="M0 118C90 118 130 62 210 74C290 86 330 40 430 58C530 76 560 28 670 46C790 66 840 34 960 52C1060 68 1120 48 1200 60V240H0Z"
      />
      <path
        className="site-backdrop-mid"
        d="M0 150C110 150 160 96 270 112C380 128 430 78 560 98C690 118 740 72 880 96C1000 116 1080 88 1200 104V240H0Z"
      />
      <path
        className="site-backdrop-near"
        d="M0 186C140 186 200 142 330 158C470 176 540 128 700 150C860 172 940 130 1100 154C1160 162 1180 150 1200 156V240H0Z"
      />
    </SceneFrame>
  );
}

export function SiteBackdrop({ place }: { place: Place }) {
  const ground = place === "ground";
  return (
    <div
      aria-hidden="true"
      className={ground ? "site-backdrop-ground" : "site-backdrop"}
      data-place={place}
      data-slot="site-backdrop"
    >
      <Ridges place={place} />
    </div>
  );
}

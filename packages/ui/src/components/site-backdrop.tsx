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
        viewBox={edge === "top" ? "0 0 1200 240" : "0 0 1200 180"}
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
          d="M0 72 L86 14 L168 60 L248 36 L360 68 L760 66 L910 42 L1040 64 L1132 10 L1200 52 V96 H0 Z"
        />
        <path
          className="site-backdrop-far"
          d="M0 78C110 78 160 36 270 46C390 58 440 22 560 34C690 48 750 18 880 32C1000 46 1080 28 1200 40V180H0Z"
        />
        <path
          className="site-backdrop-mid"
          d="M0 108C140 108 210 72 340 84C490 98 560 58 720 74C880 90 960 62 1100 78C1160 86 1184 96 1200 92V180H0Z"
        />
        <path
          className="site-backdrop-near"
          d="M0 142C160 142 240 112 390 122C560 134 660 100 840 116C1000 130 1100 114 1200 122V180H0Z"
        />
        <g className="site-backdrop-cactus">
          <path d="M980 180 V103" />
          <path d="M980 168 C966 168 952 162 944 152 C938 144 938 138 940 132" />
          <path d="M980 148 C998 146 1014 136 1022 124 C1028 114 1026 108 1022 102" />
        </g>
      </SceneFrame>
    );
  }

  return (
    <SceneFrame edge="top">
      <Stars
        points={[
          [96, 46, 1.3],
          [168, 28, 1.6],
          [940, 40, 1.2],
          [1048, 62, 1.5],
          [1124, 30, 1.1],
        ]}
      />
      <path
        className="site-backdrop-peak"
        d="M0 114 L48 62 L124 108 L168 22 L214 112 L420 108 L486 46 L650 104 L846 58 L968 110 L1056 18 L1172 98 L1200 74 V160 H0 Z"
      />
      <Sun cx={250} cy={72} id="site-backdrop-glow" r={28} />
      <g className="site-backdrop-birds">
        <path d="M700 30c14 12 24 11 36 2c12 10 22 9 34-2" strokeWidth="2.8" />
        <path d="M830 52c7 6 11 6 15 1c6 5 9 5 14-1" strokeWidth="1.5" />
      </g>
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

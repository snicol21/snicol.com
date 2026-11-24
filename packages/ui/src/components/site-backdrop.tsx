import type { ReactNode } from "react";

type Place = "sky" | "ground" | "divider";

const groundFar =
  "M0 78C110 78 160 36 270 46C390 58 440 22 560 34C690 48 750 18 880 32C1000 46 1080 28 1200 40V180H0Z";
const groundMid =
  "M0 108C140 108 210 72 340 84C490 98 560 58 720 74C880 90 960 62 1100 78C1160 86 1184 96 1200 92V180H0Z";
const groundNear =
  "M0 142C160 142 240 112 390 122C560 134 660 100 840 116C1000 130 1100 114 1200 122V180H0Z";
const dividerCutout =
  "M0 154C200 154 360 140 520 146C680 152 780 132 940 142C1060 148 1140 144 1200 150V180H0Z";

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
          <stop offset="0%" stopColor="var(--backdrop-sun-glow)" stopOpacity="0.95" />
          <stop offset="36%" stopColor="var(--backdrop-sun-glow)" stopOpacity="0.32" />
          <stop offset="100%" stopColor="var(--backdrop-sun-glow)" stopOpacity="0" />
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

function GroundRidges() {
  return (
    <>
      <path className="site-backdrop-far" d={groundFar} />
      <path className="site-backdrop-mid" d={groundMid} />
      <path className="site-backdrop-near" d={groundNear} />
    </>
  );
}

function Divider() {
  return (
    <div className="site-backdrop-divider-slot">
      <div aria-hidden="true" className="site-backdrop-divider" data-place="divider" data-slot="site-backdrop">
        <svg
          aria-hidden="true"
          className="site-backdrop-svg"
          focusable="false"
          preserveAspectRatio="none"
          viewBox="0 0 1200 180"
        >
          <GroundRidges />
          <path className="site-backdrop-cutout" d={dividerCutout} />
        </svg>
        <svg aria-hidden="true" className="site-backdrop-lizard" focusable="false" viewBox="0 0 48 20">
          <path d="M2 12C8 14 10 8 18 8C24 8 26 5 34 7C42 9 46 13 40 14C34 15 26 14 22 14L20 20L17 14L12 20L9 14C4 16 1 14 2 12Z" />
        </svg>
      </div>
    </div>
  );
}

function Ridges({ place }: { place: "sky" | "ground" }) {
  if (place === "ground") {
    return (
      <SceneFrame edge="bottom">
        <GroundRidges />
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
      <Sun cx={250} cy={72} id="site-backdrop-glow" r={28} />
      <g className="site-backdrop-birds">
        <path d="M848 30C856 24 862 24 868 28C874 24 880 24 888 30" />
        <path d="M940 49C945 44 949 44 953 47C957 44 961 44 966 49" />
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
  switch (place) {
    case "divider":
      return <Divider />;
    case "ground":
    case "sky":
      return (
        <div
          aria-hidden="true"
          className={place === "ground" ? "site-backdrop-ground" : "site-backdrop"}
          data-place={place}
          data-slot="site-backdrop"
        >
          <Ridges place={place} />
        </div>
      );
    default: {
      const exhaustive: never = place;
      return exhaustive;
    }
  }
}

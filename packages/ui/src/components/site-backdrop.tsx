import type { ReactNode } from "react";

/**
 * Temporary preview scenes. ?backdrop=1 or 2 selects one.
 * Any other value, including 3 or no param, shows 1.
 * Delete the unused concepts, the data-backdrop rules in backdrop.css,
 * and the backdrop lines in themeBootstrapScript after one scene is chosen.
 */
export const backdropConcepts = [1, 2] as const;
export type BackdropConcept = (typeof backdropConcepts)[number];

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

function Pine({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g className="site-backdrop-tree" transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M0 2-18 34h10L-16 58h10L-18 86h36L8 58h10L8 34h10Z" />
      <path d="M-3.2 86h6.4V104h-6.4Z" />
    </g>
  );
}

function RidgeSunset({ place }: { place: Place }) {
  if (place === "ground") {
    return (
      <div className="site-backdrop-concept" data-concept="1">
        <SceneFrame edge="bottom">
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
        </SceneFrame>
      </div>
    );
  }

  return (
    <div className="site-backdrop-concept" data-concept="1">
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
        <Sun cx={250} cy={72} id="site-backdrop-glow-1" r={28} />
        <g className="site-backdrop-birds">
          <path d="M620 48 l14 9 14-9" />
          <path d="M668 34 l10 7 10-7" />
          <path d="M708 56 l9 6 9-6" />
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
    </div>
  );
}

function LakeSunset({ place }: { place: Place }) {
  if (place === "ground") {
    return (
      <div className="site-backdrop-concept" data-concept="2">
        <SceneFrame edge="bottom">
          <g className="site-backdrop-ripples">
            <path d="M70 36H280" />
            <path d="M420 52H700" />
            <path d="M180 68H460" />
            <path d="M760 44H1040" />
          </g>
          <path
            className="site-backdrop-far"
            d="M0 96C220 88 460 112 740 98C960 86 1080 108 1200 100V180H0Z"
          />
          <path
            className="site-backdrop-near"
            d="M0 128C260 118 520 142 800 126C980 116 1100 134 1200 126V180H0Z"
          />
          <Pine scale={0.42} x={168} y={52} />
          <Pine scale={0.56} x={214} y={40} />
          <Pine scale={0.34} x={268} y={66} />
        </SceneFrame>
      </div>
    );
  }

  return (
    <div className="site-backdrop-concept" data-concept="2">
      <SceneFrame edge="top">
        <Stars
          points={[
            [70, 36, 1.2],
            [150, 58, 1.4],
            [1088, 34, 1.5],
            [1160, 64, 1.1],
          ]}
        />
        <Sun cx={760} cy={108} id="site-backdrop-glow-2" r={30} />
        <path
          className="site-backdrop-far"
          d="M0 128C220 120 460 142 720 124C920 112 1060 136 1200 126V240H0Z"
        />
        <path
          className="site-backdrop-near"
          d="M0 162C260 150 500 176 780 156C960 144 1080 166 1200 156V240H0Z"
        />
        <Pine scale={0.62} x={150} y={78} />
        <Pine scale={0.86} x={196} y={64} />
        <Pine scale={0.5} x={248} y={92} />
      </SceneFrame>
    </div>
  );
}

const concepts = [
  [1, RidgeSunset],
  [2, LakeSunset],
] as const;

export function SiteBackdrop({ place }: { place: Place }) {
  const ground = place === "ground";
  return (
    <div
      aria-hidden="true"
      className={ground ? "site-backdrop-ground" : "site-backdrop"}
      data-place={place}
      data-slot="site-backdrop"
    >
      {concepts.map(([id, Concept]) => (
        <Concept key={id} place={place} />
      ))}
    </div>
  );
}

import type { ReactNode } from "react";

/**
 * Temporary preview scenes. ?backdrop=1|2|3 selects one.
 * Any other value, including no param, shows 1.
 * Delete the unused concepts, the data-backdrop rules in backdrop.css,
 * and the backdrop lines in themeBootstrapScript after one scene is chosen.
 */
export const backdropConcepts = [1, 2, 3] as const;
export type BackdropConcept = (typeof backdropConcepts)[number];

function Stars({ points }: { points: readonly (readonly [number, number, number])[] }) {
  return (
    <g className="site-backdrop-stars">
      {points.map(([cx, cy, r]) => (
        <circle className="site-backdrop-star" cx={cx} cy={cy} key={`${cx}-${cy}`} r={r} />
      ))}
    </g>
  );
}

function SceneFrame({ edge, children }: { edge: "top" | "bottom"; children: ReactNode }) {
  return (
    <div className="site-backdrop-edge" data-edge={edge}>
      <svg
        className="site-backdrop-svg"
        focusable="false"
        preserveAspectRatio={edge === "top" ? "xMidYMin meet" : "xMidYMax meet"}
        viewBox="0 0 1200 240"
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

function Broadleaf({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g className="site-backdrop-tree" transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M-3 16h6V38h-6Z" />
      <circle cx="0" cy="6" r="14" />
      <circle cx="-12" cy="14" r="10" />
      <circle cx="13" cy="13" r="11" />
    </g>
  );
}

function RidgeSunset() {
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
        <circle className="site-backdrop-sun-glow" cx="250" cy="72" r="58" />
        <circle className="site-backdrop-sun" cx="250" cy="72" r="28" />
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
      <SceneFrame edge="bottom">
        <path
          className="site-backdrop-far"
          d="M0 132C120 132 180 78 300 96C430 116 490 64 640 88C790 112 860 70 1020 94C1120 112 1160 90 1200 98V240H0Z"
        />
        <path
          className="site-backdrop-mid"
          d="M0 168C150 168 220 124 360 142C520 162 600 110 760 136C920 162 1000 120 1200 146V240H0Z"
        />
        <path
          className="site-backdrop-near"
          d="M0 204C180 204 260 168 420 184C600 202 700 156 880 180C1040 200 1120 170 1200 182V240H0Z"
        />
      </SceneFrame>
    </div>
  );
}

function LakeSunset() {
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
        <circle className="site-backdrop-sun-glow" cx="760" cy="108" r="64" />
        <circle className="site-backdrop-sun" cx="760" cy="108" r="30" />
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
      <SceneFrame edge="bottom">
        <path
          className="site-backdrop-far"
          d="M0 150C240 140 480 166 740 148C960 134 1080 158 1200 148V240H0Z"
        />
        <g className="site-backdrop-reflection">
          <Pine scale={0.4} x={168} y={108} />
          <Pine scale={0.55} x={210} y={96} />
        </g>
        <g className="site-backdrop-ripples">
          <path d="M80 96H300" />
          <path d="M420 124H680" />
          <path d="M160 168H480" />
          <path d="M760 112H1040" />
          <path d="M560 196H900" />
        </g>
      </SceneFrame>
    </div>
  );
}

function MesaSunset() {
  return (
    <div className="site-backdrop-concept" data-concept="3">
      <SceneFrame edge="top">
        <Stars
          points={[
            [80, 32, 1.4],
            [210, 54, 1.1],
            [980, 28, 1.6],
            [1080, 52, 1.2],
            [1164, 24, 1.3],
          ]}
        />
        <circle className="site-backdrop-sun-glow" cx="820" cy="86" r="70" />
        <circle className="site-backdrop-sun" cx="820" cy="86" r="36" />
        <path
          className="site-backdrop-far"
          d="M0 168H150V124H240V150H420V86H600V122H760V70H940V118H1200V240H0Z"
        />
        <path className="site-backdrop-near" d="M0 198H280V168H500V186H1200V240H0Z" />
        <Broadleaf scale={0.85} x={188} y={92} />
        <g className="site-backdrop-birds">
          <path d="M430 46 l12 8 12-8" />
          <path d="M474 32 l9 6 9-6" />
        </g>
      </SceneFrame>
      <SceneFrame edge="bottom">
        <path
          className="site-backdrop-far"
          d="M0 150H200V108H340V140H620V78H840V128H1200V240H0Z"
        />
        <path className="site-backdrop-near" d="M0 196H400V164H660V182H1200V240H0Z" />
        <Broadleaf scale={1} x={230} y={112} />
        <Broadleaf scale={0.65} x={900} y={86} />
      </SceneFrame>
    </div>
  );
}

const concepts = [
  [1, RidgeSunset],
  [2, LakeSunset],
  [3, MesaSunset],
] as const;

export function SiteBackdrop() {
  return (
    <div aria-hidden="true" className="site-backdrop" data-slot="site-backdrop">
      {concepts.map(([id, Concept]) => (
        <Concept key={id} />
      ))}
    </div>
  );
}

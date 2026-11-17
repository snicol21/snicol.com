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
          <path d="M88 -44 L78 -23 L83 -19 L88 -27 L93 -19 L99 -27 L104 -23 Z" />
          <path d="M148 -36 L131 -24 L136 -22 L141 -27 L147 -22 L152 -27 L158 -24 Z" />
          <path d="M412 -46 L401 -34 L406 -32 L411 -36 L416 -32 L421 -36 L426 -34 Z" />
          <path d="M620 -42 L599 -32 L606 -31 L612 -34 L619 -31 L625 -34 L632 -32 Z" />
          <path d="M724 -46 L710 -35 L717 -34 L723 -37 L730 -34 L737 -37 L743 -35 Z" />
          <path d="M820 -40 L797 -32 L804 -31 L812 -33 L819 -31 L827 -33 L835 -32 Z" />
          <path d="M934 -44 L920 -35 L926 -33 L932 -37 L938 -33 L944 -37 L950 -35 Z" />
          <path d="M1148 -34 L1124 -23 L1131 -22 L1139 -25 L1146 -22 L1154 -25 L1161 -23 Z" />
        </g>
        <path
          className="site-backdrop-far"
          d="M0 78C110 78 160 36 270 46C390 58 440 22 560 34C690 48 750 18 880 32C1000 46 1080 28 1200 40V180H0Z"
        />
        <path
          className="site-backdrop-mid"
          d="M0 108C140 108 210 72 340 84C490 98 560 58 720 74C880 90 960 62 1100 78C1160 86 1184 96 1200 92V180H0Z"
        />
        <path
          className="site-backdrop-cactus"
          d="M900 130 V101 H862 A10 10 0 0 1 852 91 V68 A10 10 0 0 1 872 68 V91 A10 10 0 0 0 882 81 H900 V50 A17 17 0 0 1 934 50 V67 H964 A10 10 0 0 1 974 77 V52 A10 10 0 0 1 994 52 V77 A10 10 0 0 1 984 87 H934 V130 Z"
        />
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
        d="M0 168 L70 158 L104 48 L132 16 L158 62 L190 132 L214 146 L332 140 L358 86 L384 108 L422 24 L454 62 L492 40 L528 12 L566 50 L598 22 L640 76 L682 16 L718 48 L756 28 L802 10 L838 44 L876 20 L922 68 L968 18 L1008 46 L1048 12 L1088 38 L1132 18 L1168 52 L1200 88 V190 H0 Z"
      />
      <g className="site-backdrop-snow">
        <path d="M132 16 L122 28 L125 30 L129 25 L132 30 L135 25 L139 28 Z" />
        <path d="M422 24 L413 45 L418 49 L423 41 L429 49 L434 41 L440 45 Z" />
        <path d="M528 12 L516 22 L520 23 L524 20 L529 23 L533 20 L538 22 Z" />
        <path d="M598 22 L583 36 L588 38 L593 33 L598 38 L603 33 L609 36 Z" />
        <path d="M682 16 L672 31 L677 34 L682 28 L688 34 L693 28 L699 31 Z" />
        <path d="M802 10 L780 19 L786 20 L793 17 L799 20 L805 17 L811 19 Z" />
        <path d="M876 20 L857 32 L863 34 L869 30 L875 34 L881 30 L888 32 Z" />
        <path d="M968 18 L957 31 L962 33 L968 28 L974 33 L980 28 L986 31 Z" />
        <path d="M1048 12 L1038 21 L1043 22 L1047 19 L1052 22 L1056 19 L1061 21 Z" />
        <path d="M1132 18 L1113 27 L1119 28 L1124 25 L1130 28 L1135 25 L1141 27 Z" />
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

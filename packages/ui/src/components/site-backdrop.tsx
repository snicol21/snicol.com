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
          <stop className="site-backdrop-glow-stop" offset="0%" stopOpacity="0.92" />
          <stop className="site-backdrop-glow-stop" offset="18%" stopOpacity="0.4" />
          <stop className="site-backdrop-glow-stop" offset="100%" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} fill={`url(#${id})`} r={r * 4.4} />
      <circle className="site-backdrop-sun" cx={cx} cy={cy} r={r} />
    </>
  );
}

function pt(cx: number, base: number, scale: number, x: number, y: number) {
  return `${(cx + x * scale).toFixed(1)} ${(base + y * scale).toFixed(1)}`;
}

function saguaroD(cx: number, base: number, scale: number) {
  const x = (n: number) => (cx + n * scale).toFixed(1);
  const y = (n: number) => (base + n * scale).toFixed(1);
  const r = (n: number) => (n * scale).toFixed(1);
  return [
    `M${x(-17)} ${y(0)}`,
    `V${y(-29)}`,
    `H${x(-55)}`,
    `A${r(10)} ${r(10)} 0 0 1 ${x(-65)} ${y(-39)}`,
    `V${y(-62)}`,
    `A${r(10)} ${r(10)} 0 0 1 ${x(-45)} ${y(-62)}`,
    `V${y(-39)}`,
    `A${r(10)} ${r(10)} 0 0 0 ${x(-35)} ${y(-49)}`,
    `H${x(-17)}`,
    `V${y(-80)}`,
    `A${r(17)} ${r(17)} 0 0 1 ${x(17)} ${y(-80)}`,
    `V${y(-63)}`,
    `H${x(47)}`,
    `A${r(10)} ${r(10)} 0 0 1 ${x(57)} ${y(-53)}`,
    `V${y(-78)}`,
    `A${r(10)} ${r(10)} 0 0 1 ${x(77)} ${y(-78)}`,
    `V${y(-53)}`,
    `A${r(10)} ${r(10)} 0 0 1 ${x(67)} ${y(-43)}`,
    `H${x(17)}`,
    `V${y(0)}Z`,
  ].join(" ");
}

function Saguaro({
  cx,
  base,
  scale,
  ribs = true,
}: {
  cx: number;
  base: number;
  scale: number;
  ribs?: boolean;
}) {
  const p = (x: number, y: number) => pt(cx, base, scale, x, y);
  const y = (n: number) => (base + n * scale).toFixed(1);
  const rib = [-8, 0, 8].map((offset) => `M${p(offset, -72)} V${y(offset === 0 ? -10 : -16)}`).join(" ");
  return (
    <g className="site-backdrop-cactus">
      <path d={saguaroD(cx, base, scale)} />
      <path className="site-backdrop-shade" d={`M${p(2, -74)} L${p(15, -76)} L${p(15, -8)} L${p(3, -6)} Z`} />
      {ribs ? <path className="site-backdrop-rib" d={rib} strokeWidth={1.6 * scale} /> : null}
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
        <g className="site-backdrop-mesa">
          <path d="M48 96 L78 58 L168 56 L198 96 Z" />
          <path d="M430 104 L462 64 L590 62 L624 104 Z" />
          <path className="site-backdrop-distant" d="M1008 100 L1034 72 L1136 70 L1164 100 Z" />
        </g>
        <path
          className="site-backdrop-mid"
          d="M0 108C140 108 210 72 340 84C490 98 560 58 720 74C880 90 960 62 1100 78C1160 86 1184 96 1200 92V180H0Z"
        />
        <g className="site-backdrop-cloud site-backdrop-distant">
          <ellipse cx="240" cy="8" rx="78" ry="7" />
          <ellipse cx="860" cy="-6" rx="64" ry="6" />
        </g>
        <g className="site-backdrop-distant">
          <Saguaro cx={168} base={126} ribs={false} scale={0.28} />
          <Saguaro cx={1048} base={122} ribs={false} scale={0.24} />
        </g>
        <path
          className="site-backdrop-near"
          d="M0 142C160 142 240 112 390 122C560 134 660 100 840 116C1000 130 1100 114 1200 122V180H0Z"
        />
        <Saguaro cx={300} base={150} scale={0.5} />
        <Saguaro cx={620} base={146} scale={0.42} />
        <Saguaro cx={1090} base={152} scale={0.48} />
        <path
          className="site-backdrop-dune"
          d="M0 160C150 148 240 168 380 154C530 138 660 166 820 150C980 134 1100 162 1200 152V180H0Z"
        />
        <Saguaro cx={860} base={166} scale={0.96} />
        <path className="site-backdrop-agave" d="M500 168 L484 146 L492 164 L494 142 L500 162 L506 142 L508 164 L516 146 Z" />
        <g className="site-backdrop-grass">
          <path d="M120 170 Q122 160 118 156 M120 170 Q116 158 118 152 M120 170 Q126 160 124 154" />
          <path d="M700 168 Q702 158 698 154 M700 168 Q696 156 698 150 M700 168 Q706 158 704 152" />
          <path className="site-backdrop-distant" d="M980 166 Q982 158 978 154 M980 166 Q976 156 978 152" />
        </g>
        <g className="site-backdrop-rock">
          <path d="M210 172 Q218 172 220 166 Q214 164 206 166 Z" />
          <path d="M740 174 Q750 174 752 168 Q744 166 736 168 Z" />
          <path d="M1140 170 Q1148 170 1150 166 Q1144 164 1136 166 Z" />
        </g>
        <path
          className="site-backdrop-joshua"
          d="M150 162 L148 128 L132 116 L146 120 L138 102 L150 118 L162 104 L154 120 L170 114 L154 128 L152 162 Z"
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
          [430, 36, 1.1],
          [700, 22, 1.2],
          [820, 40, 1],
          [940, 40, 1.5],
          [1048, 24, 1.1],
          [1180, 34, 1.1],
        ]}
      />
      <path
        className="site-backdrop-moon"
        d="M1112 18 A16 16 0 1 0 1112 50 A11 11 0 1 1 1112 18 Z"
      />
      <g className="site-backdrop-cloud">
        <ellipse cx="140" cy="42" rx="72" ry="8" />
        <ellipse cx="640" cy="30" rx="86" ry="7" />
        <ellipse cx="960" cy="46" rx="58" ry="6" />
      </g>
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
      <Sun cx={268} cy={78} id="site-backdrop-glow" r={40} />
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

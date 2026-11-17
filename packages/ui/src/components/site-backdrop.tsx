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
          <stop className="site-backdrop-glow-stop" offset="0%" stopOpacity="0.9" />
          <stop className="site-backdrop-glow-stop" offset="28%" stopOpacity="0.22" />
          <stop className="site-backdrop-glow-stop" offset="62%" stopOpacity="0" />
          <stop className="site-backdrop-glow-stop" offset="100%" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} fill={`url(#${id})`} r={r * 2} />
      <circle className="site-backdrop-sun" cx={cx} cy={cy} r={r} />
    </>
  );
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
  const x = (n: number) => (cx + n * scale).toFixed(1);
  const y = (n: number) => (base + n * scale).toFixed(1);
  const rib = [-6, 6].map((offset) => `M${x(offset)} ${y(-58)} V${y(-10)}`).join(" ");
  return (
    <g className="site-backdrop-cactus">
      <path d={saguaroD(cx, base, scale)} />
      {ribs ? <path className="site-backdrop-rib" d={rib} strokeWidth={0.7 * scale} /> : null}
    </g>
  );
}

function Cloud({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g className="site-backdrop-cloud" transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx="16" cy="5" rx="14" ry="6" />
      <ellipse cx="34" cy="2" rx="16" ry="8" />
      <ellipse cx="52" cy="5" rx="13" ry="6" />
      <ellipse cx="36" cy="8" rx="30" ry="3.5" />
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
          d="M0 72 C50 64 100 56 150 50 L196 2 L248 48 C320 40 390 54 450 46 L512 -2 L580 44 C660 36 740 50 830 40 L912 4 L978 42 C1060 36 1140 48 1200 42 V150 H0 Z"
        />
        <g className="site-backdrop-snow">
          <path d="M186 16 L190 12 L196 2 L202 14 L208 10 L214 18 Z" />
          <path d="M500 14 L506 8 L512 -2 L518 10 L524 6 L530 16 Z" />
          <path d="M900 18 L906 12 L912 4 L918 14 L924 10 L932 20 Z" />
        </g>
        <path
          className="site-backdrop-far"
          d="M0 78C110 78 160 36 270 46C390 58 440 22 560 34C690 48 750 18 880 32C1000 46 1080 28 1200 40V180H0Z"
        />
        <path
          className="site-backdrop-mid"
          d="M0 108C140 108 210 72 340 84C490 98 560 58 720 74C880 90 960 62 1100 78C1160 86 1184 96 1200 92V180H0Z"
        />
        <Cloud scale={0.75} x={330} y={-28} />
        <Cloud scale={0.7} x={690} y={-24} />
        <g className="site-backdrop-prop">
          <Saguaro cx={210} base={132} scale={0.32} />
          <Saguaro cx={540} base={128} scale={0.28} />
          <Saguaro cx={1120} base={134} scale={0.3} />
        </g>
        <path
          className="site-backdrop-near"
          d="M0 142C160 142 240 112 390 122C560 134 660 100 840 116C1000 130 1100 114 1200 122V180H0Z"
        />
        <path
          className="site-backdrop-dune"
          d="M0 160C150 148 240 168 380 154C530 138 660 166 820 150C980 134 1100 162 1200 152V180H0Z"
        />
        <Saguaro cx={860} base={166} scale={0.96} />
        <g className="site-backdrop-prop">
          <path className="site-backdrop-agave" d="M748 172 L708 164 L742 170 L714 156 L740 168 L724 150 L738 166 L736 146 L744 166 L756 144 L750 166 L770 150 L756 168 L780 158 L760 170 L788 166 L752 172 Z" />
          <g className="site-backdrop-grass">
            <path d="M800 172 Q803 158 798 152 M800 172 Q794 156 797 148 M800 172 Q808 158 806 150" />
            <path d="M990 170 Q993 158 988 152 M990 170 Q985 156 988 148" />
          </g>
          <g className="site-backdrop-rock">
            <path d="M812 174 Q828 174 832 164 Q820 160 808 164 Z" />
            <path d="M1004 172 Q1018 172 1022 164 Q1012 160 1000 164 Z" />
          </g>
          <path
            className="site-backdrop-joshua"
            d="M150 164 L147 126 L128 112 L122 96 L130 100 L118 84 L134 98 L146 108 L148 92 L142 78 L154 96 L156 112 L168 100 L176 82 L166 96 L178 108 L164 118 L156 126 L154 164 Z"
          />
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
          [430, 36, 1.1],
          [700, 22, 1.2],
          [820, 40, 1],
          [940, 40, 1.5],
          [1048, 24, 1.1],
          [1180, 34, 1.1],
        ]}
      />
      <Cloud x={340} y={22} />
      <Cloud scale={0.8} x={680} y={18} />
      <Cloud scale={0.7} x={1124} y={30} />
      <path
        className="site-backdrop-peak"
        d="M0 150 C40 140 80 118 112 96 L136 32 L168 94 C210 128 280 140 340 126 C390 108 450 86 478 74 L512 22 L552 76 C630 98 720 86 800 94 C870 78 940 66 980 58 L1024 18 L1068 64 C1120 84 1160 94 1200 98 V190 H0 Z"
      />
      <g className="site-backdrop-snow">
        <path d="M126 46 L130 40 L136 32 L142 42 L148 38 L156 48 Z" />
        <path d="M500 38 L506 30 L512 22 L518 32 L524 28 L532 40 Z" />
        <path d="M1012 34 L1018 26 L1024 18 L1030 28 L1036 24 L1044 36 Z" />
      </g>
      <path className="site-backdrop-moon" d="M748 20 A12 12 0 1 0 748 44 A8 12 0 1 1 748 20 Z" />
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

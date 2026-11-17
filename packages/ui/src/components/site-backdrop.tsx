import type { ReactNode } from "react";

type Place = "sky" | "ground";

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
          d="M380 28C420 28 448 -16 486 -28C524 -16 552 28 592 28Z M780 36C818 36 844 -6 882 -18C920 -6 946 36 984 36Z"
        />
        <path
          className="site-backdrop-snow"
          d="M474 -16C480 -24 486 -28 492 -22C488 -16 480 -12 476 -14Z M870 -6C876 -14 882 -18 888 -12C884 -6 876 -2 872 -4Z"
        />
        <Sun cx={240} cy={16} id="site-backdrop-glow-ground" r={22} />
        <path
          className="site-backdrop-far"
          d="M0 46C140 46 190 34 300 40C460 48 560 26 700 36C860 46 960 28 1100 38C1160 42 1180 38 1200 40V180H0Z"
        />
        <path
          className="site-backdrop-mid"
          d="M0 84C160 84 250 68 420 76C600 84 720 62 900 72C1060 82 1140 72 1200 76V180H0Z"
        />
        <path
          className="site-backdrop-near"
          d="M0 122C170 122 280 106 460 114C660 124 780 106 980 116C1100 124 1160 114 1200 118V180H0Z"
        />
      </SceneFrame>
    );
  }

  return (
    <SceneFrame edge="top">
      <path className="site-backdrop-moon" d="M748 42A11 11 0 1 0 748 64A7 11 0 1 1 748 42Z" />
      <path
        className="site-backdrop-peak"
        d="M470 118C500 118 524 64 556 46C588 64 612 118 642 118Z M830 122C858 122 878 72 906 56C934 72 954 122 982 122Z"
      />
      <path
        className="site-backdrop-snow"
        d="M544 60C548 50 556 46 564 54C560 60 552 66 546 64Z M894 70C898 62 906 56 914 64C910 70 900 76 896 74Z"
      />
      <Sun cx={200} cy={62} id="site-backdrop-glow-sky" r={22} />
      <path
        className="site-backdrop-far"
        d="M0 108C140 108 180 96 280 102C400 110 500 92 640 100C800 110 900 90 1040 100C1120 108 1160 100 1200 104V240H0Z"
      />
      <path
        className="site-backdrop-mid"
        d="M0 150C160 150 260 134 440 142C640 152 760 132 960 142C1080 150 1140 140 1200 144V240H0Z"
      />
      <path
        className="site-backdrop-near"
        d="M0 186C180 186 300 170 480 178C680 188 800 168 1000 178C1100 186 1160 176 1200 180V240H0Z"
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

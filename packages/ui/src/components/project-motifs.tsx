import type { ReactNode } from "react";

export const projectMotifIds = [
  "automated-insights",
  "design-system",
  "admin-console",
  "clabsi",
  "hcposh",
  "snicol-com",
  "nicol-family-story",
  "leisel-rose",
] as const;

export type ProjectMotifId = (typeof projectMotifIds)[number];

function MotifSvg({ children }: { children: ReactNode }) {
  return (
    <svg aria-hidden="true" className="motif-svg" focusable="false" viewBox="0 0 640 400">
      <rect className="motif-sky" width="640" height="400" />
      {children}
    </svg>
  );
}

function AutomatedInsights() {
  return (
    <MotifSvg>
      <circle className="motif-sun" cx="128" cy="92" r="28" />
      <rect className="motif-far" x="210" y="150" width="300" height="18" rx="9" />
      <circle className="motif-near" cx="250" cy="250" r="28" />
      <circle className="motif-near" cx="330" cy="250" r="28" />
      <circle className="motif-ground" cx="410" cy="250" r="28" />
    </MotifSvg>
  );
}

function DesignSystem() {
  return (
    <MotifSvg>
      <rect className="motif-far" x="120" y="90" width="160" height="90" rx="16" />
      <rect className="motif-near" x="300" y="90" width="160" height="90" rx="16" />
      <rect className="motif-sun" x="120" y="210" width="160" height="90" rx="16" />
      <rect className="motif-ground" x="300" y="210" width="160" height="90" rx="16" />
    </MotifSvg>
  );
}

function AdminConsole() {
  return (
    <MotifSvg>
      <rect className="motif-far" x="170" y="80" width="300" height="240" rx="24" />
      <circle className="motif-sun" cx="250" cy="168" r="28" />
      <rect className="motif-near" x="300" y="150" width="120" height="36" rx="8" />
      <rect className="motif-ground" x="210" y="230" width="220" height="18" rx="9" />
    </MotifSvg>
  );
}

function Clabsi() {
  return (
    <MotifSvg>
      <circle className="motif-sun" cx="500" cy="90" r="26" />
      <path className="motif-near" d="M80 250h120l30-70 40 120 36-80 28 30h200" />
    </MotifSvg>
  );
}

function Hcposh() {
  return (
    <MotifSvg>
      <rect className="motif-far" x="200" y="70" width="240" height="270" rx="16" />
      <rect className="motif-ground" x="236" y="120" width="168" height="16" rx="8" />
      <rect className="motif-ground" x="236" y="160" width="140" height="16" rx="8" />
      <rect className="motif-near" x="236" y="220" width="90" height="48" rx="10" />
    </MotifSvg>
  );
}

function SnicolCom() {
  return (
    <MotifSvg>
      <rect className="motif-ground" x="80" y="300" width="480" height="28" rx="8" />
      <rect className="motif-far" x="110" y="90" width="120" height="180" rx="16" />
      <rect className="motif-near" x="260" y="130" width="120" height="140" rx="16" />
      <rect className="motif-sun" x="410" y="70" width="120" height="200" rx="16" />
    </MotifSvg>
  );
}

function NicolFamilyStory() {
  return (
    <MotifSvg>
      <circle className="motif-sun" cx="500" cy="88" r="26" />
      <rect className="motif-ground" x="292" y="248" width="56" height="72" rx="10" />
      <circle className="motif-far" cx="320" cy="168" r="78" />
      <circle className="motif-near" cx="248" cy="196" r="42" />
      <circle className="motif-near" cx="392" cy="196" r="42" />
      <circle className="motif-sun" cx="320" cy="132" r="18" />
    </MotifSvg>
  );
}

function LeiselRose() {
  return (
    <MotifSvg>
      <circle className="motif-sun" cx="512" cy="86" r="24" />
      <rect className="motif-far" x="148" y="78" width="168" height="244" rx="20" />
      <rect className="motif-near" x="176" y="118" width="112" height="18" rx="9" />
      <rect className="motif-ground" x="176" y="156" width="84" height="18" rx="9" />
      <circle className="motif-sun" cx="232" cy="248" r="28" />
      <rect className="motif-near" x="348" y="118" width="144" height="204" rx="22" />
      <circle className="motif-ground" cx="420" cy="196" r="36" />
      <rect className="motif-sun" x="392" y="248" width="56" height="18" rx="9" />
    </MotifSvg>
  );
}

const motifs = {
  "automated-insights": AutomatedInsights,
  "design-system": DesignSystem,
  "admin-console": AdminConsole,
  clabsi: Clabsi,
  hcposh: Hcposh,
  "snicol-com": SnicolCom,
  "nicol-family-story": NicolFamilyStory,
  "leisel-rose": LeiselRose,
} satisfies Record<ProjectMotifId, () => ReactNode>;

export function ProjectMotif({ id }: { id: ProjectMotifId }) {
  const Motif = motifs[id];
  return <Motif />;
}

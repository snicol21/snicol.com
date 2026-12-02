import React, { type ReactElement } from "react";
import { pageMarkIdFromPath, pageMarks, type MarkId, type MarkShape, type PageMarkId } from "../page-mark-data";

type MarkProps = {
  readonly className?: string;
};

function shapeKey(shape: MarkShape, index: number): string {
  switch (shape.kind) {
    case "path":
      return `path-${index}`;
    case "circle":
      return `circle-${shape.cx}-${shape.cy}`;
    case "rect":
      return `rect-${shape.x}-${shape.y}-${index}`;
    default: {
      const unreachable: never = shape;
      return unreachable;
    }
  }
}

function MarkShapeView({ shape }: { readonly shape: MarkShape }) {
  switch (shape.kind) {
    case "path":
      return <path d={shape.d} />;
    case "circle":
      return <circle cx={shape.cx} cy={shape.cy} fill={shape.fill ? "currentColor" : "none"} r={shape.r} />;
    case "rect":
      return <rect height={shape.height} rx={shape.rx} width={shape.width} x={shape.x} y={shape.y} />;
    default: {
      const unreachable: never = shape;
      return unreachable;
    }
  }
}

function MarkSvg({ id, className }: { readonly id: MarkId; readonly className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      height="16"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
      viewBox="0 0 16 16"
      width="16"
    >
      {pageMarks[id].map((shape, index) => (
        <MarkShapeView key={shapeKey(shape, index)} shape={shape} />
      ))}
    </svg>
  );
}

export function PenLine(props: MarkProps) {
  return <MarkSvg className={props.className} id="blog" />;
}

export function StickyNote(props: MarkProps) {
  return <MarkSvg className={props.className} id="notes" />;
}

export function BookOpen(props: MarkProps) {
  return <MarkSvg className={props.className} id="journal" />;
}

export function Briefcase(props: MarkProps) {
  return <MarkSvg className={props.className} id="portfolio" />;
}

export function Palette(props: MarkProps) {
  return <MarkSvg className={props.className} id="design" />;
}

export function SquareTerminal(props: MarkProps) {
  return <MarkSvg className={props.className} id="cli" />;
}

export function User(props: MarkProps) {
  return <MarkSvg className={props.className} id="about" />;
}

export function Sun(props: MarkProps) {
  return <MarkSvg className={props.className} id="now" />;
}

export function FileText(props: MarkProps) {
  return <MarkSvg className={props.className} id="resume" />;
}

export function LogIn(props: MarkProps) {
  return <MarkSvg className={props.className} id="login" />;
}

export function LayoutDashboard(props: MarkProps) {
  return <MarkSvg className={props.className} id="admin" />;
}

export function SquarePen(props: MarkProps) {
  return <MarkSvg className={props.className} id="cms" />;
}

export function LogOut(props: MarkProps) {
  return <MarkSvg className={props.className} id="sign-out" />;
}

const markComponent = {
  blog: PenLine,
  notes: StickyNote,
  journal: BookOpen,
  portfolio: Briefcase,
  design: Palette,
  cli: SquareTerminal,
  about: User,
  now: Sun,
  resume: FileText,
  login: LogIn,
  admin: LayoutDashboard,
  cms: SquarePen,
} as const satisfies Record<PageMarkId, (props: MarkProps) => ReactElement>;

export function PageMark({ className, path }: { readonly className?: string; readonly path: string }) {
  const id = pageMarkIdFromPath(path);
  if (!id) throw new Error(`No page mark for ${path}`);
  const Mark = markComponent[id];
  return <Mark className={className} />;
}

export function PageHeaderMark({ path }: { readonly path: string }) {
  return <PageMark className="snicol-page-mark" path={path} />;
}

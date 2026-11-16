"use client";

import { useCallback, useEffect, useState, type CSSProperties } from "react";

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

export const boopDefaults = {
  x: 2,
  y: -4,
  rotation: -8,
  scale: 1.05,
  timing: 150,
} as const;

export type BoopConfig = {
  readonly x?: number;
  readonly y?: number;
  readonly rotation?: number;
  readonly scale?: number;
  readonly timing?: number;
};

export type BoopStyle = CSSProperties & {
  readonly "--snicol-boop-x": string;
  readonly "--snicol-boop-y": string;
  readonly "--snicol-boop-rotation": string;
  readonly "--snicol-boop-scale": string;
};

export type UseBoopResult = {
  readonly isBooped: boolean;
  readonly className: "snicol-boop";
  readonly style: BoopStyle;
  readonly dataBooped: "true" | "false";
  readonly trigger: () => void;
  readonly onMouseEnter: () => void;
  readonly onFocus: () => void;
};

function readReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia(reducedMotionQuery).matches;
}

export function useBoop(config: BoopConfig = {}): UseBoopResult {
  const x = config.x ?? boopDefaults.x;
  const y = config.y ?? boopDefaults.y;
  const rotation = config.rotation ?? boopDefaults.rotation;
  const scale = config.scale ?? boopDefaults.scale;
  const timing = config.timing ?? boopDefaults.timing;
  const [isBooped, setIsBooped] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia(reducedMotionQuery);
    const sync = () => {
      setReducedMotion(media.matches);
      if (media.matches) setIsBooped(false);
    };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!isBooped) return;
    const timeoutId = window.setTimeout(() => setIsBooped(false), timing);
    return () => window.clearTimeout(timeoutId);
  }, [isBooped, timing]);

  const trigger = useCallback(() => {
    if (readReducedMotion()) return;
    setIsBooped(true);
  }, []);

  const active = isBooped && !reducedMotion;
  const style: BoopStyle = {
    "--snicol-boop-x": `${x}px`,
    "--snicol-boop-y": `${y}px`,
    "--snicol-boop-rotation": `${rotation}deg`,
    "--snicol-boop-scale": String(scale),
  };

  return {
    isBooped: active,
    className: "snicol-boop",
    style,
    dataBooped: active ? "true" : "false",
    trigger,
    onMouseEnter: trigger,
    onFocus: trigger,
  };
}

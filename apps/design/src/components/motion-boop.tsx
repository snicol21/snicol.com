"use client";

import { boopDefaults, useBoop } from "@snicol/ui/use-boop";

export function MotionBoop() {
  const boop = useBoop();

  return (
    <div className="motion-demo">
      <h3>Boop</h3>
      <p>
        Hover or focus the button. It translates by {boopDefaults.x}px and {boopDefaults.y}px, rotates{" "}
        {boopDefaults.rotation}deg, and scales to {boopDefaults.scale}. It holds for {boopDefaults.timing}ms, then
        springs back.
      </p>
      <button
        type="button"
        className={`motion-target ${boop.className}`}
        style={boop.style}
        data-booped={boop.dataBooped}
        onMouseEnter={boop.onMouseEnter}
        onFocus={boop.onFocus}
      >
        Boop
      </button>
      <p className="motion-state">{boop.isBooped ? "Booped" : "At rest"}</p>
    </div>
  );
}

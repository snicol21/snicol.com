"use client";

import { useSyncExternalStore } from "react";
import { acceptInstallPrompt, installOffer, subscribeInstallOffer, type InstallOffer } from "../pwa";

function hiddenOffer(): InstallOffer {
  return "hidden";
}

export function InstallControl() {
  const offer = useSyncExternalStore(subscribeInstallOffer, installOffer, hiddenOffer);
  if (offer === "hidden") return null;
  if (offer === "ios") {
    return (
      <p className="site-shell-install-hint">
        Add to Home Screen. In Safari, open Share, then choose Add to Home Screen.
      </p>
    );
  }
  return (
    <div className="site-shell-install">
      <button className="snicol-bar" type="button" onClick={() => void acceptInstallPrompt()}>
        Install app
      </button>
    </div>
  );
}

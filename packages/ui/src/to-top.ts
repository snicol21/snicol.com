const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

type CornerKey = {
  readonly key: string;
  readonly repeat: boolean;
  readonly altKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;
};

/** Space on the corner link. Down stops the page scroll. Up activates, the same moment a button would click. Shift+Space is left alone so the page scrolls up, the same as Back to top. */
export function cornerBackKeyAction(event: CornerKey, phase: "down" | "up"): "ignore" | "prevent" | "activate" {
  if (event.key !== " " && event.key !== "Spacebar") return "ignore";
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return "ignore";
  if (phase === "down" || event.repeat) return "prevent";
  return "activate";
}

/** A keyboard Shift+Space can still synthesize a click. That click must not go back. A mouse Shift+click has detail above 0 and still goes back. */
export function cornerBackClickAction(event: { readonly shiftKey: boolean; readonly detail: number }): "back" | "scroll" {
  if (event.shiftKey && event.detail === 0) return "scroll";
  return "back";
}
const gatedRoots = ["/notes", "/journal", "/admin", "/cms"] as const;

/** Public pages only. Gated routes and the CMS editor never render the control. */
export function showsToTop(pathname: string | undefined): boolean {
  if (pathname === undefined || pathname.length === 0) return true;
  return !gatedRoots.some((root) => pathname === root || pathname.startsWith(`${root}/`));
}

function scrollTimelineSupported(): boolean {
  return typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("animation-timeline: scroll()");
}

/** The anchor constructor is not required. A render without that global still mounts the control. */
function isToTopLink(node: Element | null): node is HTMLAnchorElement {
  return node !== null && node.tagName === "A";
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia(reducedMotionQuery).matches;
}

function focusShell(button: HTMLAnchorElement) {
  const shell = button.closest(".site-shell");
  if (shell === null) return;
  const focus: unknown = Reflect.get(shell, "focus");
  if (typeof focus !== "function") return;
  focus.call(shell, { preventScroll: true });
}

/** Click jumps home without a hash. Older browsers also toggle data-shown after two screens. */
export function bindToTop(root: ParentNode): () => void {
  // Old iOS reports a Home Screen app only through navigator.standalone. The CSS media query covers the rest.
  if (Reflect.get(window.navigator, "standalone") === true) document.documentElement.dataset.standalone = "true";
  const button = root.querySelector("a.to-top");
  if (!isToTopLink(button)) return () => {};

  const onClick = (event: Event) => {
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    focusShell(button);
  };
  button.addEventListener("click", onClick);

  if (scrollTimelineSupported()) {
    return () => {
      button.removeEventListener("click", onClick);
    };
  }

  const rail = button.closest(".to-top-rail");
  let frame = 0;
  let shown = false;
  const update = () => {
    frame = 0;
    const unit = rail === null ? window.innerHeight : rail.clientHeight;
    const next = window.scrollY >= 2 * unit;
    if (next === shown) return;
    shown = next;
    button.dataset.shown = String(next);
  };
  const onScroll = () => {
    if (frame !== 0) return;
    frame = requestAnimationFrame(update);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", update);
  update();

  return () => {
    button.removeEventListener("click", onClick);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", update);
    if (frame !== 0) cancelAnimationFrame(frame);
  };
}

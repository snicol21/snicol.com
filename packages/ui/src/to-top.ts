const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
const gatedRoots = ["/notes", "/journal", "/admin", "/cms"] as const;

/** Public pages only. Gated routes and the CMS editor never render the control. */
export function showsToTop(pathname: string | undefined): boolean {
  if (pathname === undefined || pathname.length === 0) return true;
  return !gatedRoots.some((root) => pathname === root || pathname.startsWith(`${root}/`));
}

function scrollTimelineSupported(): boolean {
  return typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("animation-timeline: scroll()");
}

/** Click jumps home without a hash. Older browsers also toggle data-shown after two screens. */
export function bindToTop(root: ParentNode): () => void {
  const button = root.querySelector(".to-top");
  if (!(button instanceof HTMLAnchorElement)) return () => {};

  const reduce = window.matchMedia(reducedMotionQuery);
  const onClick = (event: Event) => {
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: reduce.matches ? "auto" : "smooth" });
    const shell = button.closest(".site-shell");
    if (shell instanceof HTMLElement) shell.focus({ preventScroll: true });
  };
  button.addEventListener("click", onClick);

  if (scrollTimelineSupported()) {
    return () => {
      button.removeEventListener("click", onClick);
    };
  }

  let frame = 0;
  let shown = false;
  const update = () => {
    frame = 0;
    const next = window.scrollY >= 2 * window.innerHeight;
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

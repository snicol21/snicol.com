"use client";

function markPointerJump() {
  const target = document.getElementById("content");
  if (!(target instanceof HTMLElement)) return;
  target.dataset.pointerJump = "";
  const clear = () => {
    delete target.dataset.pointerJump;
  };
  target.addEventListener("blur", clear, { once: true });
  window.addEventListener(
    "keydown",
    () => {
      if (document.activeElement === target) return;
      clear();
    },
    { once: true },
  );
}

export function StartReadingLink() {
  return (
    <a className="post-hero-cue snicol-link" href="#content" onPointerDown={markPointerJump}>
      <span className="post-hero-cue-label">Start reading</span>
      <svg className="post-hero-cue-arrow" viewBox="0 0 16 16" aria-hidden="true">
        <path
          d="M8 3v8.5M4.25 8.25 8 12l3.75-3.75"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </a>
  );
}

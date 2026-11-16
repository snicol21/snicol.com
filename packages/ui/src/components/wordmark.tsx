export const wordmarkLabel = "snicol.com, home";

export function WordmarkText() {
  return (
    <span className="site-shell-mark">
      <span className="site-shell-wordmark-s">s</span>
      <span className="site-shell-wordmark-n">n</span>
      <span className="site-shell-wordmark-icol">icol</span>
      <span className="site-shell-wordmark-com">.com</span>
    </span>
  );
}

export function WordmarkLink({ className = "site-shell-wordmark snicol-bar" }: { className?: string }) {
  return (
    <a className={className} href="/" aria-label={wordmarkLabel}>
      <WordmarkText />
    </a>
  );
}

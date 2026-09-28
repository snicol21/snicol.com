export function PortfolioPreview() {
  return (
    <div className="preview-frame">
      <p className="preview-eyebrow">apps/portfolio</p>
      <p className="text-xs text-muted-foreground">Selected portfolio</p>
      <h3 className="mt-2 mb-3 font-display text-2xl leading-tight tracking-tight">Useful things, made with care.</h3>
      <p className="mb-4 max-w-md text-sm text-muted-foreground">
        A small selection of digital products and systems shaped around people, not process.
      </p>
      <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
        <div>
          <p className="font-medium">Field Notes</p>
          <p className="text-muted-foreground">A calmer way to collect observations, references, and next steps.</p>
        </div>
        <span aria-hidden className="text-muted-foreground">
          ↗
        </span>
      </div>
    </div>
  );
}

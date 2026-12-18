import { pageHeaderLabel } from "@snicol/ui/site-routes";

export function PortfolioPreview() {
  return (
    <div className="preview-frame">
      <p className="preview-eyebrow">apps/portfolio</p>
      <p className="section-label">{pageHeaderLabel("/portfolio")}</p>
      <h3 className="mt-2 mb-3 font-display text-2xl leading-tight tracking-tight">Portfolio</h3>
      <p className="mb-4 max-w-md text-sm text-muted-foreground">
        Useful things, made with care. A small selection of digital products and systems shaped around people, not process.
      </p>
      <div className="border-t border-border pt-3">
        <p className="section-label">Mayo Clinic Platform, 2024 to now</p>
        <p className="mt-3 text-sm font-medium">Automated Insights</p>
        <p className="text-sm text-muted-foreground">
          A research app that turns plain-language requests into patient cohorts.
        </p>
      </div>
    </div>
  );
}

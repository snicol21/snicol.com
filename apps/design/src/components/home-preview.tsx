import { pageHeaderLabel } from "@snicol/ui/site-routes";

// Title and lede are copied from apps/home/src/app/page.tsx.
// Home does not export them. The label is pageHeaderLabel, the same string Home renders.
export function HomePreview() {
  return (
    <div className="preview-frame">
      <p className="preview-eyebrow">apps/home</p>
      <p className="section-label">{pageHeaderLabel("/")}</p>
      <h3 className="mt-2 mb-3 font-display text-2xl leading-tight tracking-tight">
        I build design systems and front-end platforms at Mayo Clinic Platform.
      </h3>
      <p className="max-w-md text-sm text-muted-foreground">
        Off the clock I&apos;m a softball dad, a ballet chauffeur, and my son&apos;s biggest fan on the soccer
        sideline. I still play indoor soccer too, just older and a little short on wind.
      </p>
      <aside className="font-hand preview-aside">From Salt Lake City.</aside>
    </div>
  );
}

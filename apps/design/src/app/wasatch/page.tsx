import Link from "next/link";
import { MediaFrame } from "@snicol/ui/components/media-frame";
import { sitePageMetadata } from "@snicol/ui/site-title";

export const metadata = sitePageMetadata("Wasatch", {
  description: "The Wasatch hero drawing and MediaFrame from @snicol/ui.",
});

export default function WasatchPage() {
  return (
    <main className="frame">
      <div className="frame-inner">
        <Link className="back-link snicol-link" href="/">
          Back to catalog
        </Link>

        <section className="hero" aria-labelledby="wasatch-title">
          <h1 id="wasatch-title">Wasatch</h1>
          <p>
            The home hero shows a drawn skyline of the Wasatch. Light shows the sun. Dark shows the moon and a few
            stars. The display control switches the theme, and the drawing follows.
          </p>
        </section>

        <section className="section" aria-labelledby="wasatch-frame-title">
          <div className="section-heading">
            <h2 id="wasatch-frame-title">Media frame</h2>
            <p>The same frame holds the drawing now and a photo later.</p>
          </div>
          <MediaFrame className="wasatch-demo" />
        </section>

        <section className="section" aria-labelledby="wasatch-motion-title">
          <div className="section-heading">
            <h2 id="wasatch-motion-title">Reduced motion</h2>
          </div>
          <p className="motion-note">
            Hover or focus the frame and a small skier shows on the ridge. When the browser reports{" "}
            <code>prefers-reduced-motion: reduce</code>, the sun and moon swap with no transition and no animation. The
            skier stays hidden.
          </p>
        </section>
      </div>
    </main>
  );
}

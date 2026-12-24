import { PageHeaderMark } from "@snicol/ui/components/page-marks";
import { PageTraversal } from "@snicol/ui/components/page-traversal";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { crumbTrail, routeCrumb } from "@snicol/ui/site-routes";
import { snicolTheme } from "@snicol/ui";
import { siteMetadata } from "@/site-metadata";
import { MotionBoop } from "@/components/motion-boop";
import { designNeighbors } from "@/content/design-neighbors";

export const metadata = siteMetadata.sitePageMetadata("Motion", {
  description:
    "Motion in @snicol/ui: a 450ms spring, lift, a 34ms press, and the useBoop hook. Under reduced motion, transforms turn off and color changes stay.",
  path: "/design/motion",
});

export default function MotionPage() {
  const neighbors = designNeighbors("/design/motion");
  return (
    <main className="frame">
      <div className="frame-inner">
        <SitePageHeader
          breadcrumb={crumbTrail({ label: "Motion" }, [routeCrumb("/design", "ancestor")])}
          leading={<PageHeaderMark path="/design" />}
          subtitle={<p>Animate transform and opacity. Inline links transition color and underline, and they do not move.</p>}
          title="Motion"
          titleId="motion-title"
        />

        <section className="section" aria-labelledby="motion-tokens-title">
          <div className="section-heading">
            <h2 id="motion-tokens-title">Tokens</h2>
            <p>The spring curve is 450ms and peaks at 4%. Lift uses ease-out. Press is 34ms.</p>
          </div>
          <dl className="motion-tokens">
            <div>
              <dt>--snicol-ease-spring</dt>
              <dd className="motion-token">{snicolTheme.motion.easings.spring}</dd>
            </div>
            <div>
              <dt>--snicol-duration-spring</dt>
              <dd className="motion-token">{snicolTheme.motion.durations.spring}</dd>
            </div>
            <div>
              <dt>--snicol-motion-duration-fast</dt>
              <dd className="motion-token">{snicolTheme.motion.durations.fast}</dd>
            </div>
          </dl>
        </section>

        <section className="section" aria-labelledby="motion-helpers-title">
          <div className="section-heading">
            <h2 id="motion-helpers-title">Helpers</h2>
            <p>Lift and press are CSS classes. Boop is the useBoop hook.</p>
          </div>
          <div className="motion-demos">
            <div className="motion-demo">
              <h3>Lift</h3>
              <p>Hover the button. It moves up 1px, then eases back.</p>
              <button type="button" className="motion-target snicol-lift">
                Lift
              </button>
            </div>
            <div className="motion-demo">
              <h3>Press</h3>
              <p>Press the button. It scales to 0.96, then releases over 250ms.</p>
              <button type="button" className="motion-target snicol-press">
                Press
              </button>
            </div>
            <MotionBoop />
          </div>
        </section>

        <section className="section" aria-labelledby="motion-reduced-title">
          <div className="section-heading">
            <h2 id="motion-reduced-title">Reduced motion</h2>
          </div>
          <p className="motion-note">
            When the browser reports <code>prefers-reduced-motion: reduce</code>, transform rules do not apply.
            Color changes still use the color enter and exit durations. The sun and moon swap with no transition
            and no animation. The useBoop hook also refuses to start a boop while that query matches. Inline links
            do not transform.
          </p>
        </section>
        <PageTraversal
          ariaLabel="Design navigation"
          indexHref="/design"
          indexLabel="Back to Design"
          next={neighbors?.next}
          previous={neighbors?.previous}
        />
      </div>
    </main>
  );
}

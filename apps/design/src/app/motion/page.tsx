import type { Metadata } from "next";
import Link from "next/link";
import { snicolTheme } from "@snicol/ui";
import { MotionBoop } from "@/components/motion-boop";

export const metadata: Metadata = {
  title: "Snicol | Motion",
  description: "Spring tokens, lift, press, and the useBoop hook from @snicol/ui.",
};

export default function MotionPage() {
  return (
    <main className="frame">
      <div className="frame-inner">
        <Link className="back-link snicol-link" href="/">
          Back to catalog
        </Link>

        <section className="hero" aria-labelledby="motion-title">
          <h1 id="motion-title">Motion</h1>
          <p>Animate transform and opacity. Inline links transition color and underline, and they do not move.</p>
        </section>

        <section className="section" aria-labelledby="motion-tokens-title">
          <div className="section-heading">
            <h2 id="motion-tokens-title">Tokens</h2>
            <p>The spring curve is 600ms. The fast duration stays 120ms.</p>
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
              <p>Hover or focus the button. It moves up 2px, then springs back. Cards use the same lift.</p>
              <button type="button" className="motion-target snicol-lift">
                Lift
              </button>
            </div>
            <div className="motion-demo">
              <h3>Press</h3>
              <p>Press the button. It scales to 0.97 while it is active.</p>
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
            When the browser reports <code>prefers-reduced-motion: reduce</code>, lift, press, boop, and the theme
            icons keep transform at none. The sun and moon swap with no transition and no animation. An opacity fade
            can still run on lift, press, and boop, and it uses the 120ms fast duration. The useBoop hook also refuses
            to start a boop while that query matches. Inline links do not transform.
          </p>
        </section>
      </div>
    </main>
  );
}

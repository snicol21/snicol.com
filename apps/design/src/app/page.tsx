import Link from "next/link";
import { Badge } from "@snicol/ui/components/ui/badge";
import { Separator } from "@snicol/ui/components/ui/separator";
import { catalog } from "@/content/catalog";
import { CatalogList } from "@/components/catalog-list";
import { HomePreview } from "@/components/home-preview";
import { InteractiveShowcase } from "@/components/interactive-showcase";
import { PortfolioPreview } from "@/components/portfolio-preview";
import { StaticShowcase } from "@/components/static-showcase";
import { TokenPalette } from "@/components/token-palette";
import { TypeScale } from "@/components/type-scale";
import { WordmarkOptions } from "@/components/wordmark-options";

const allA11yNotes = catalog.flatMap((entry) => entry.a11yNotes.map((note) => ({ slug: entry.slug, note })));

export default function DesignCatalog() {
  return (
    <main className="frame">
      <div className="frame-inner">
        <section className="hero" aria-labelledby="catalog-title">
          <Badge variant="outline" className="mb-4">
            <span className="status-dot" aria-hidden="true" />
            @snicol/ui {catalog.length} components ready
          </Badge>
          <h1 id="catalog-title">The design catalog for @snicol/ui</h1>
          <p>
            Tokens, type scale, motion, component states, and the real home and portfolio pages that consume them.
            Verify a change here before it reaches production.
          </p>
        </section>

        <section className="section" aria-labelledby="tokens-title">
          <div className="section-heading">
            <h2 id="tokens-title">Token palette</h2>
            <p>Semantic colors, light value over dark value, from the same tokens.ts consumed by every app.</p>
          </div>
          <TokenPalette />
        </section>

        <section className="section" aria-labelledby="type-title">
          <div className="section-heading">
            <h2 id="type-title">Type scale</h2>
            <p>Display, body, hand, the section label, and the size scale.</p>
          </div>
          <TypeScale />
        </section>

        <WordmarkOptions />

        <section className="section" aria-labelledby="motion-title">
          <div className="section-heading">
            <h2 id="motion-title">Motion</h2>
            <p>Spring tokens, lift, press, and boop.</p>
          </div>
          <Link className="text-link snicol-link" href="/motion">
            Open the motion page
          </Link>
        </section>

        <section className="section" aria-labelledby="wasatch-title">
          <div className="section-heading">
            <h2 id="wasatch-title">Wasatch</h2>
            <p>The home hero scene and the frame around it.</p>
          </div>
          <Link className="text-link snicol-link" href="/wasatch">
            Open the Wasatch scene
          </Link>
        </section>

        <section className="section" aria-labelledby="components-title">
          <div className="section-heading">
            <h2 id="components-title">Component states</h2>
            <p>Server-rendered variants above; interactive, client-only behavior below.</p>
          </div>
          <StaticShowcase />
          <Separator className="my-8" />
          <InteractiveShowcase />
        </section>

        <section className="section" aria-labelledby="catalog-title-2">
          <div className="section-heading">
            <h2 id="catalog-title-2">Catalog</h2>
            <p>Every entry links to its own examples and accessibility notes.</p>
          </div>
          <CatalogList entries={catalog} />
        </section>

        <section className="section" aria-labelledby="registry-title">
          <div className="section-heading">
            <h2 id="registry-title">Registry proof</h2>
            <p>Compare the packaged Button with the local shadcn CLI copy before changing registry output.</p>
          </div>
          <Link className="text-link snicol-link" href="/registry-proof">
            Open the registry proof
          </Link>
        </section>

        <section className="section" aria-labelledby="previews-title">
          <div className="section-heading">
            <h2 id="previews-title">Real page previews</h2>
            <p>The actual copy and structure from apps/home and apps/portfolio, not stand-ins.</p>
          </div>
          <div className="preview-pair">
            <HomePreview />
            <PortfolioPreview />
          </div>
        </section>

        <section className="section" aria-labelledby="a11y-title">
          <div className="section-heading">
            <h2 id="a11y-title">Accessibility notes</h2>
            <p>Collected from every catalog entry. Read these before shipping.</p>
          </div>
          <ul className="a11y-list">
            {allA11yNotes.map(({ slug, note }, index) => (
              <li key={`${slug}-${index}`}>
                <strong>{slug}.</strong> {note}
              </li>
            ))}
          </ul>
        </section>

        <footer className="footer">
          <span>@snicol/ui design catalog</span>
          <span>Independent application at /design</span>
        </footer>
      </div>
    </main>
  );
}

import Link from "next/link";
import { MediaFrame } from "@snicol/ui/components/media-frame";
import { PageHeaderMark } from "@snicol/ui/components/page-marks";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { crumbTrail, pageHeaderLabel, routeCrumb } from "@snicol/ui/site-routes";
import { Image } from "@/components/site-image";
import { Card } from "@snicol/ui/components/ui/card";
import { Separator } from "@snicol/ui/components/ui/separator";
import { publishedPortfolioProjects } from "../content/projects-page";

export const revalidate = 600;

const suitPortrait = {
  // Portfolio public files are served under basePath. next/image fetches this path.
  src: "/portfolio/spencer_suit_cartoon.jpg",
  width: 864,
  height: 1152,
  alt: "Illustration of Spencer winking in a suit, jacket over his shoulder",
} as const;

export default async function Portfolio() {
  const workProjects = await publishedPortfolioProjects();
  return (
    <main className="portfolio-shell">
      <header className="portfolio-header">
        <SitePageHeader
          breadcrumb={crumbTrail(routeCrumb("/portfolio", "current"))}
          label={pageHeaderLabel("/portfolio")}
          leading={<PageHeaderMark path="/portfolio" />}
          subtitle={
            <p className="lede">
              Useful things, made with care. A small selection of digital products and systems shaped around people, not process.
            </p>
          }
          title="Portfolio"
        />
        <div className="portfolio-portrait">
          <Card className="portrait-card gap-0 overflow-hidden p-0">
            <Image
              alt={suitPortrait.alt}
              height={suitPortrait.height}
              sizes="(min-width: 640px) 180px, 160px"
              src={suitPortrait.src}
              style={{ display: "block", width: "100%", height: "auto" }}
              width={suitPortrait.width}
            />
          </Card>
        </div>
      </header>

      <section className="projects" aria-labelledby="projects-title">
        <Separator className="portfolio-divider" />
        <div className="section-heading">
          <h2 id="projects-title">Projects</h2>
          <span>Seven pieces</span>
        </div>
        <div className="work-grid">
          {workProjects.map((project) => (
            <Link className="work-card snicol-lift snicol-press snicol-card-lift" href={`/${project.slug}`} key={project.slug}>
              <MediaFrame
                decorative
                className="work-card-frame"
                media={{ kind: "motif", motif: project.motif, label: project.title }}
              />
              <p className="section-label">{project.label}</p>
              <h2>{project.title}</h2>
              <p className="work-card-summary">{project.summary}</p>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}

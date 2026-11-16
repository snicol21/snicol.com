import Link from "next/link";
import { MediaFrame } from "@snicol/ui/components/media-frame";
import { Separator } from "@snicol/ui/components/ui/separator";
import { workProjects } from "../content/projects";

export default function Portfolio() {
  return (
    <main className="portfolio-shell">
      <header className="portfolio-header">
        <p className="section-label">Selected portfolio</p>
        <h1>Useful things, made with care.</h1>
        <p className="lede">
          A small selection of digital products and systems shaped around
          people, not process.
        </p>
      </header>

      <section className="projects" aria-labelledby="projects-title">
        <Separator className="portfolio-divider" />
        <div className="section-heading">
          <h2 id="projects-title">Projects</h2>
          <span>Six pieces</span>
        </div>
        <div className="work-grid">
          {workProjects.map((project) => (
            <Link className="work-card snicol-lift snicol-press" href={`/${project.slug}`} key={project.slug}>
              <MediaFrame
                decorative
                className="work-card-frame"
                media={{ kind: "motif", motif: project.slug, label: project.title }}
              />
              <p className="section-label">{project.label}</p>
              <h2>{project.title}</h2>
              <p className="work-card-summary">{project.summary}</p>
            </Link>
          ))}
        </div>
      </section>

      <footer className="footer">
        <span>Open to thoughtful collaborations.</span>
        <a className="snicol-link" href="/">Return home</a>
      </footer>
    </main>
  );
}

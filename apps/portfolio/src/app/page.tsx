import Image from "next/image";
import Link from "next/link";
import { Button } from "@snicol/ui/components/ui/button";
import { Separator } from "@snicol/ui/components/ui/separator";
import { portfolioProjects } from "../content/projects";
import { ProjectDisclosure } from "../components/project-disclosure";

export default function Portfolio() {
  return (
    <main className="portfolio-shell">
      <nav className="portfolio-nav" aria-label="Primary navigation">
        <Link className="wordmark" href="/">
          Snicol / Work
        </Link>
        <a className="text-link" href="/">
          Home
        </a>
      </nav>

      <header className="portfolio-header">
        <div className="portfolio-mark">
          <Image
            src="/portfolio/seed-mark.svg"
            alt=""
            width={72}
            height={72}
            priority
          />
          <p className="eyebrow">Selected portfolio</p>
        </div>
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
          <span>Selected piece</span>
        </div>
        <div className="project-list">
          {portfolioProjects.map((project) => (
            <ProjectDisclosure
              key={project.publicPath}
              project={project}
              action={
                <Button asChild className="case-study-action" variant="outline">
                  <Link href={project.href}>Open the case study</Link>
                </Button>
              }
            />
          ))}
        </div>
      </section>

      <footer className="footer">
        <span>Open to thoughtful collaborations.</span>
        <a href="/">Return home</a>
      </footer>
    </main>
  );
}

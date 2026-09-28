import Image from "next/image";
import Link from "next/link";

type Project = {
  title: string;
  summary: string;
  tags: readonly string[];
  href: string;
};

const projects: readonly Project[] = [
  {
    title: "Field Notes",
    summary: "A calmer way to collect observations, references, and next steps.",
    tags: ["Product", "Interface"],
    href: "/projects/example",
  },
];

export default function Portfolio() {
  return (
    <main className="portfolio-shell">
      <nav className="portfolio-nav" aria-label="Primary navigation">
        <a className="wordmark" href="/portfolio">
          Snicol / Work
        </a>
        <a className="text-link" href="/">
          Home
        </a>
      </nav>

      <header className="portfolio-header">
        <Image
          src="/portfolio/seed-mark.svg"
          alt=""
          width={72}
          height={72}
          priority
        />
        <p className="eyebrow">Selected portfolio</p>
        <h1>Useful things, made with care.</h1>
        <p className="lede">
          A small selection of digital products and systems shaped around
          people, not process.
        </p>
      </header>

      <section className="projects" aria-labelledby="projects-title">
        <div className="section-heading">
          <h2 id="projects-title">Projects</h2>
          <span>01 selected piece</span>
        </div>
        <div className="project-list">
          {projects.map((project, index) => (
            <article className="project-card" key={project.title}>
              <span className="project-number">0{index + 1}</span>
              <div>
                <h3>{project.title}</h3>
                <p>{project.summary}</p>
                <ul aria-label={`${project.title} tags`}>
                  {project.tags.map((tag) => (
                    <li key={tag}>{tag}</li>
                  ))}
                </ul>
              </div>
              <Link className="arrow-link" href={project.href} aria-label={`Read about ${project.title}`}>
                ↗
              </Link>
            </article>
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

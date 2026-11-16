import Link from "next/link";
import { notFound } from "next/navigation";
import { portfolioProjects } from "../../../content/projects";

const project = portfolioProjects.find(
  (entry) => entry.publicPath === "/portfolio/projects/example",
);

export default function ExampleProject() {
  if (!project) notFound();

  return (
    <main className="portfolio-shell">
      <article className="portfolio-header project-page">
        <p className="section-label">Case study</p>
        <h1>{project.title}</h1>
        <p className="lede">{project.summary}</p>
        <p className="project-detail-copy">{project.detail}</p>
        <Link className="text-link snicol-link" href="/">
          All projects
        </Link>
      </article>
    </main>
  );
}

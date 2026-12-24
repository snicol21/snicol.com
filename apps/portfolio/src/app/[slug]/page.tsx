import { notFound } from "next/navigation";
import { MediaFrame } from "@snicol/ui/components/media-frame";
import { PageHeaderMark } from "@snicol/ui/components/page-marks";
import { PageTraversal } from "@snicol/ui/components/page-traversal";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { crumbTrail, routeCrumb } from "@snicol/ui/site-routes";
import { Badge } from "@snicol/ui/components/ui/badge";
import { siteMetadata } from "@/site-metadata";
import { projectDescriptions } from "../../content/project-descriptions";
import { publishedPortfolioProjects, workProjectFromList } from "../../content/projects-page";

export const revalidate = 600;

export async function generateStaticParams() {
  const projects = await publishedPortfolioProjects();
  return projects.map((project) => ({ slug: project.slug }));
}

function isProjectDescriptionSlug(slug: string): slug is keyof typeof projectDescriptions {
  return slug in projectDescriptions;
}

function projectDescription(slug: string, summary: string): string {
  if (isProjectDescriptionSlug(slug)) return projectDescriptions[slug];
  return summary;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const match = workProjectFromList(slug, await publishedPortfolioProjects());
  if (!match) return siteMetadata.sitePageMetadata("Not found");
  return siteMetadata.sitePageMetadata(match.project.title, {
    description: projectDescription(match.project.slug, match.project.summary),
    path: `/portfolio/${match.project.slug}`,
  });
}

export default async function WorkDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const match = workProjectFromList(slug, await publishedPortfolioProjects());
  if (!match) notFound();
  const { project, previous, next } = match;

  return (
    <main className="portfolio-shell">
      <article className="work-detail">
        <SitePageHeader
          breadcrumb={crumbTrail({ label: project.title }, [routeCrumb("/portfolio", "ancestor")])}
          leading={<PageHeaderMark path="/portfolio" />}
          subtitle={<p className="lede">{project.summary}</p>}
          title={project.title}
        />
        <p className="project-meta">{project.label}</p>
        <MediaFrame media={{ kind: "motif", motif: project.motif, label: project.title }} />
        <section aria-labelledby="did-title">
          <h2 id="did-title">What I did</h2>
          <p>{project.did}</p>
        </section>
        {project.builtWith ? (
          <section aria-labelledby="built-title">
            <h2 id="built-title">Built with</h2>
            <ul className="work-chips">
              {project.builtWith.map((item) => (
                <li key={item}>
                  <Badge variant="outline">{item}</Badge>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {project.readMore ? (
          <section aria-labelledby="read-title">
            <h2 id="read-title">Read more</h2>
            <ul className="work-links">
              {project.readMore.map((item) => (
                <li key={item.href}>
                  <a className="snicol-link" href={item.href}>
                    {item.title}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {project.link ? (
          <p>
            <a className="snicol-link work-catalog-link" href={project.link.href}>
              {project.link.title}
            </a>
          </p>
        ) : null}
        <PageTraversal
          ariaLabel="Project navigation"
          indexHref="/portfolio"
          indexLabel="All projects"
          next={next ? { href: `/portfolio/${next.slug}`, title: next.title } : undefined}
          previous={previous ? { href: `/portfolio/${previous.slug}`, title: previous.title } : undefined}
        />
      </article>
    </main>
  );
}

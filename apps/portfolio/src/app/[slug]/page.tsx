import Link from "next/link";
import { notFound } from "next/navigation";
import { MediaFrame } from "@snicol/ui/components/media-frame";
import { PageHeaderMark } from "@snicol/ui/components/page-marks";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { crumbTrail, routeCrumb } from "@snicol/ui/site-routes";
import { Badge } from "@snicol/ui/components/ui/badge";
import { siteMetadata } from "@/site-metadata";
import { projectDescriptions } from "../../content/project-descriptions";
import { workProject, workProjects } from "../../content/projects";

export const dynamicParams = false;

export function generateStaticParams() {
  return workProjects.map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const match = workProject(slug);
  if (!match) return siteMetadata.sitePageMetadata("Not found");
  return siteMetadata.sitePageMetadata(match.project.title, {
    description: projectDescriptions[match.project.slug],
    path: `/portfolio/${match.project.slug}`,
  });
}

export default async function WorkDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const match = workProject(slug);
  if (!match) notFound();
  const { project, next } = match;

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
        <MediaFrame media={{ kind: "motif", motif: project.slug, label: project.title }} />
        <section aria-labelledby="did-title">
          <h2 id="did-title">What I did</h2>
          <p>{project.did}</p>
        </section>
        {"builtWith" in project ? (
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
        {"readMore" in project ? (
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
        {"link" in project ? (
          <p>
            <a className="snicol-link work-catalog-link" href={project.link.href}>
              {project.link.title}
            </a>
          </p>
        ) : null}
        <footer className="work-footer">
          <Link className="snicol-link" href={`/${next.slug}`}>
            Next: {next.title}
          </Link>
        </footer>
      </article>
    </main>
  );
}

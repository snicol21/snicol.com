import { PageHeaderMark } from "@snicol/ui/components/page-marks";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { pageIcons } from "@snicol/ui/site-icons";
import { crumbTrail, pageHeaderLabel, routeCrumb, siteContacts } from "@snicol/ui/site-routes";
import { Button } from "@snicol/ui/components/ui/button";
import { Card } from "@snicol/ui/components/ui/card";
import { FramedPhoto } from "@/components/framed-photo";
import { loadResumePage, type ResumePageContent, type ResumeRole } from "@/content/resume-page";
import { homePortraits } from "@/content/portraits";
import { siteMetadata } from "@/site-metadata";

export const revalidate = 600;

export const metadata = {
  ...siteMetadata.sitePageMetadata("Resume", {
    description:
      "Spencer Nicol's resume. Principal Platform Engineer in Salt Lake City, with roles at Mayo Clinic Platform, b.well Connected Health, and Health Catalyst.",
    path: "/resume",
  }),
  icons: pageIcons("resume"),
};

function RoleBlock({ role }: { role: ResumeRole }) {
  return (
    <div className="resume-role-block">
      <h3 className="resume-role">
        <span className="resume-role-title">{role.title}</span>, {role.company}
      </h3>
      <p className="resume-meta">{role.meta}</p>
      <ul>
        {role.bullets.map((bullet) => (
          <li key={bullet}>{bullet}</li>
        ))}
      </ul>
    </div>
  );
}

export function ResumeView({ page }: { readonly page: ResumePageContent }) {
  return (
    <main className="resume">
      <SitePageHeader
        actions={
          <Button asChild className="resume-download">
            <a href={page.pdfUrl} download="resume.pdf">
              Download PDF
            </a>
          </Button>
        }
        breadcrumb={crumbTrail(routeCrumb("/resume", "current"))}
        label={pageHeaderLabel("/resume")}
        leading={<PageHeaderMark path="/resume" />}
        subtitle={<p className="resume-tagline">{page.tagline}</p>}
        title="Resume"
      />

      <div className="resume-layout">
        <aside className="resume-sidebar">
          <Card className="now-card">
            <h2 id="resume-contact">Contact</h2>
            <ul className="resume-contacts">
              {siteContacts.map((contact) => (
                <li key={contact.id}>
                  <a className="snicol-link" href={contact.href}>
                    {contact.label}
                  </a>
                </li>
              ))}
            </ul>
          </Card>
          <FramedPhoto
            photo={homePortraits.desk}
            sizes="(min-width: 64rem) 18rem, calc(100vw - 3rem)"
          />
          <Card className="now-card">
            <h2 id="resume-skills">Skills</h2>
            <p className="resume-skills">{page.skills}</p>
          </Card>
        </aside>

        <div className="resume-main">
          <Card className="now-card">
            <h2 id="resume-summary">Summary</h2>
            <p className="resume-summary">{page.summary}</p>
          </Card>

          <Card className="now-card">
            <h2 id="resume-experience">Experience</h2>
            <div className="resume-roles">
              {page.experience.map((role) => (
                <RoleBlock key={`${role.title}-${role.meta}`} role={role} />
              ))}
            </div>
          </Card>

          <Card className="now-card">
            <h2 id="resume-education">Education</h2>
            <div className="resume-education">
              {page.education.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </Card>

          <Card className="now-card">
            <h2 id="resume-publications">Publications</h2>
            <div className="resume-roles">
              {page.publications.map((publication) => (
                <div className="resume-publication" key={publication.url}>
                  <p>
                    <a className="snicol-link" href={publication.url}>{publication.title}</a>. {publication.venue}{" "}
                    <span className="resume-print-url">{publication.url}</span>
                  </p>
                  <ul>
                    {publication.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Card>

          <Card className="now-card">
            <h2 id="resume-volunteering">Volunteering</h2>
            <div className="resume-roles">
              {page.volunteering.map((role) => (
                <RoleBlock key={`${role.title}-${role.meta}`} role={role} />
              ))}
            </div>
          </Card>
        </div>
      </div>
    </main>
  );
}

export default async function ResumePage() {
  const page = await loadResumePage();
  return <ResumeView page={page} />;
}

import { PageHeaderMark } from "@snicol/ui/components/page-marks";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { pageIcons } from "@snicol/ui/site-icons";
import { crumbTrail, pageHeaderLabel, routeCrumb, siteContacts } from "@snicol/ui/site-routes";
import { Button } from "@snicol/ui/components/ui/button";
import { Card } from "@snicol/ui/components/ui/card";
import { FramedPhoto } from "@/components/framed-photo";
import { homePortraits } from "@/content/portraits";
import { siteMetadata } from "@/site-metadata";

export const metadata = {
  ...siteMetadata.sitePageMetadata("Resume", {
    description:
      "Spencer Nicol's resume. Principal Platform Engineer in Salt Lake City, with roles at Mayo Clinic Platform, b.well Connected Health, and Health Catalyst.",
    path: "/resume",
  }),
  icons: pageIcons("resume"),
};

type ResumeRole = {
  title: string;
  company: string;
  meta: string;
  bullets: readonly string[];
};

type ResumePublication = {
  title: string;
  venue: string;
  url: string;
  bullets: readonly string[];
};

const tagline = "Spencer Nicol, Principal Platform Engineer, Salt Lake City, Utah";

const summary =
  "I've spent more than a decade building software in healthcare, from data architecture to full-stack web apps. I like finding simple answers to complex problems, and letting the computer do the work it should.";

const experience = [
  {
    title: "Principal Platform Engineer",
    company: "Mayo Clinic Platform",
    meta: "Sep 2024 to present · Remote",
    bullets: [
      "Lead a team of three engineers building Automated Insights, a research app that turns plain-language requests into patient cohorts.",
      "Own the front-end design, including real-time streaming responses and rich, interactive cohort views for researchers.",
      "Keep growing the Admin Console and SMART on FHIR integration work started in the previous role.",
    ],
  },
  {
    title: "Senior Platform Engineer",
    company: "Mayo Clinic Platform",
    meta: "Aug 2023 to Sep 2024 · Remote",
    bullets: [
      "Built the Mayo Clinic Platform design system from the ground up. It's a monorepo with a React component library on Material UI, design tokens in Style Dictionary, fonts, and an icon library. Almost every platform front end now uses it, and it's backed by dedicated engineering and design teams.",
      "Built the Admin Console, the core app for managing users, organizations, groups, applications, and access, with flexible admin roles for client administrators.",
      "Built shared auth utilities on NextAuth and a custom access-control system backed by SpiceDB.",
      "Built a reusable app template that speeds up new front-end apps and keeps them consistent on auth, access control, and design.",
      "Core member of the Integration team, bringing internal and external SMART on FHIR apps into EHRs.",
    ],
  },
  {
    title: "Senior Software Engineer",
    company: "b.well Connected Health",
    meta: "Nov 2021 to Jul 2023 · Remote",
    bullets: [
      "Built front-end features with web components and suggested ways to improve the UI.",
      "Brought in Lit, a framework-agnostic web component library, so our components could be embedded in other products.",
      "Proposed and led proof-of-concept projects for web component development.",
      "Worked with the team to add dependency injection tooling, which made a later move to mobile frameworks easier.",
    ],
  },
  {
    title: "Senior Software Engineer",
    company: "Health Catalyst",
    meta: "Aug 2018 to Nov 2021 · Salt Lake City, Utah",
    bullets: [
      "Redesigned the interface of Atlas, the metadata dictionary site used by the Data Governance team.",
      "Rebuilt our Azure DevOps pipelines with newer continuous integration features.",
      "Designed and built a SQL Server auditing system on Azure automation that replaced a vendor product. Audits moved to Azure Blob Storage, with Event Grid triggers for better performance.",
    ],
  },
  {
    title: "Lead Product Architect",
    company: "Health Catalyst",
    meta: "Jan 2016 to Jul 2018 · Salt Lake City, Utah",
    bullets: [
      "Led development and deployment of the Clinical DOS Mart, which turns raw healthcare data into core parts of the Catalyst Analytics Platform, with documentation and version control for install and upgrades.",
      "Created HCPosh, a PowerShell module that generates data documentation and diagrams and supports source control for data marts.",
    ],
  },
  {
    title: "Senior Data Architect",
    company: "Health Catalyst",
    meta: "Jan 2012 to Dec 2015 · Salt Lake City, Utah",
    bullets: [
      "Helped build an automated infection surveillance algorithm for Stanford Health Care that cut nurses' manual chart reviews by 90 to 95 percent.",
      "Worked with the data science team at Indiana University Health on a predictive model that helped reduce bloodstream infection rates by 30 percent.",
      "Led an automated review process for patient survey data and comments at Stanford Health Care, screening out protected health information and inappropriate language before comments reached physician profile pages.",
    ],
  },
] as const satisfies readonly ResumeRole[];

const education = [
  "Full-Stack Web Development, DevMountain, 2017",
  "Bachelor's degree in Finance, University of Utah, 2009 to 2011",
] as const;

const skills =
  "TypeScript, React, Redux, Lit, Node.js, Python, Git, Microsoft SQL Server, PowerShell, Azure DevOps, GitHub, data warehousing, Microsoft Excel, QlikView";

const publications = [
  {
    title: "Assessing patient risk of central line-associated bacteremia via machine learning",
    venue: "National Center for Biotechnology Information (PubMed), April 2018.",
    url: "https://www.ncbi.nlm.nih.gov/pubmed/29661634",
    bullets: [
      "Built features for a model that predicts central line-associated bloodstream infections (CLABSI), using 70,218 patient encounters from a large academic health system. The study found 15 variables that matter for prediction.",
    ],
  },
  {
    title: "Leveraging Internal Knowledge to Create a Central Line Associated Bloodstream Infection Surveillance and Reporting Tool",
    venue: "American Journal of Infection Control (AJIC), June 2013.",
    url: "https://www.ajicjournal.org/article/S0196-6553(13)00406-9/abstract",
    bullets: [
      "Helped build electronic algorithms for CLABSI surveillance that cut the time needed for CDC reporting by more than 90 percent.",
    ],
  },
] as const satisfies readonly ResumePublication[];

const volunteering = [
  {
    title: "Ward Executive Secretary",
    company: "The Church of Jesus Christ of Latter-day Saints",
    meta: "Jul 2019 to Feb 2023 · West Jordan, Utah",
    bullets: [
      "Managed ward leaders' calendars with Calendly and started OurWardApp.com so members could book their own appointments.",
    ],
  },
  {
    title: "Missionary",
    company: "The Church of Jesus Christ of Latter-day Saints",
    meta: "May 2004 to May 2006 · Hartford, Connecticut",
    bullets: [
      "Led a team of 12 missionaries for 13 months and learned to speak Spanish fluently.",
    ],
  },
] as const satisfies readonly ResumeRole[];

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

export default function ResumePage() {
  return (
    <main className="resume">
      <SitePageHeader
        actions={
          <Button asChild className="resume-download">
            <a href="/resume.pdf" download="resume.pdf">
              Download PDF
            </a>
          </Button>
        }
        breadcrumb={crumbTrail(routeCrumb("/resume", "current"))}
        label={pageHeaderLabel("/resume")}
        leading={<PageHeaderMark path="/resume" />}
        subtitle={<p className="resume-tagline">{tagline}</p>}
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
            <p className="resume-skills">{skills}</p>
          </Card>
        </aside>

        <div className="resume-main">
          <Card className="now-card">
            <h2 id="resume-summary">Summary</h2>
            <p className="resume-summary">{summary}</p>
          </Card>

          <Card className="now-card">
            <h2 id="resume-experience">Experience</h2>
            <div className="resume-roles">
              {experience.map((role) => (
                <RoleBlock key={`${role.title}-${role.meta}`} role={role} />
              ))}
            </div>
          </Card>

          <Card className="now-card">
            <h2 id="resume-education">Education</h2>
            <div className="resume-education">
              {education.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </Card>

          <Card className="now-card">
            <h2 id="resume-publications">Publications</h2>
            <div className="resume-roles">
              {publications.map((publication) => (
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
              {volunteering.map((role) => (
                <RoleBlock key={`${role.title}-${role.meta}`} role={role} />
              ))}
            </div>
          </Card>
        </div>
      </div>
    </main>
  );
}

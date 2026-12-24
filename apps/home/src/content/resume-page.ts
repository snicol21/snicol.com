import { siteOrigin } from "@snicol/ui/site-title";

const timeoutMs = 2000;
const revalidateSeconds = 600;
const defaultPdfUrl = "/resume.pdf";

export const resumePageTag = "resume-page";

export type ResumeRole = {
  readonly title: string;
  readonly company: string;
  readonly meta: string;
  readonly bullets: readonly string[];
};

export type ResumePublication = {
  readonly title: string;
  readonly venue: string;
  readonly url: string;
  readonly bullets: readonly string[];
};

export type ResumePageContent = {
  readonly tagline: string;
  readonly summary: string;
  readonly pdfUrl: string;
  readonly skills: string;
  readonly experience: readonly ResumeRole[];
  readonly education: readonly string[];
  readonly publications: readonly ResumePublication[];
  readonly volunteering: readonly ResumeRole[];
};

export const fallbackResumePage: ResumePageContent = {
  tagline: "Spencer Nicol, Principal Platform Engineer, Salt Lake City, Utah",
  summary:
    "I've spent more than a decade building software in healthcare, from data architecture to full-stack web apps. I like finding simple answers to complex problems, and letting the computer do the work it should.",
  pdfUrl: defaultPdfUrl,
  skills:
    "TypeScript, React, Redux, Lit, Node.js, Python, Git, Microsoft SQL Server, PowerShell, Azure DevOps, GitHub, data warehousing, Microsoft Excel, QlikView",
  experience: [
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
  ],
  education: [
    "Full-Stack Web Development, DevMountain, 2017",
    "Bachelor's degree in Finance, University of Utah, 2009 to 2011",
  ],
  publications: [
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
  ],
  volunteering: [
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
      bullets: ["Led a team of 12 missionaries for 13 months and learned to speak Spanish fluently."],
    },
  ],
};

type LoadResumePageOptions = {
  readonly fetchImpl?: typeof fetch;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function optionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function resumePdfUrl(value: unknown): string {
  return optionalText(value) ?? defaultPdfUrl;
}

function resumeBullets(value: unknown): string[] | undefined {
  if (!Array.isArray(value) || value.length === 0) return undefined;
  const bullets: string[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) return undefined;
    const text = optionalText(entry.text);
    if (!text) return undefined;
    bullets.push(text);
  }
  return bullets;
}

function resumeRole(value: unknown): ResumeRole | undefined {
  if (!isRecord(value)) return undefined;
  const title = optionalText(value.title);
  const company = optionalText(value.company);
  const meta = optionalText(value.meta);
  const bullets = resumeBullets(value.bullets);
  if (!title || !company || !meta || !bullets) return undefined;
  return { title, company, meta, bullets };
}

function resumeRoles(value: unknown): ResumeRole[] | undefined {
  if (!Array.isArray(value) || value.length === 0) return undefined;
  const roles: ResumeRole[] = [];
  for (const entry of value) {
    const role = resumeRole(entry);
    if (!role) return undefined;
    roles.push(role);
  }
  return roles;
}

function resumeEducation(value: unknown): string[] | undefined {
  if (!Array.isArray(value) || value.length === 0) return undefined;
  const lines: string[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) return undefined;
    const line = optionalText(entry.line);
    if (!line) return undefined;
    lines.push(line);
  }
  return lines;
}

function resumePublication(value: unknown): ResumePublication | undefined {
  if (!isRecord(value)) return undefined;
  const title = optionalText(value.title);
  const venue = optionalText(value.venue);
  const url = optionalText(value.url);
  const bullets = resumeBullets(value.bullets);
  if (!title || !venue || !url || !bullets) return undefined;
  return { title, venue, url, bullets };
}

function resumePublications(value: unknown): ResumePublication[] | undefined {
  if (!Array.isArray(value) || value.length === 0) return undefined;
  const publications: ResumePublication[] = [];
  for (const entry of value) {
    const publication = resumePublication(entry);
    if (!publication) return undefined;
    publications.push(publication);
  }
  return publications;
}

export function resumePageFromPayload(payload: unknown): ResumePageContent | undefined {
  if (!isRecord(payload)) return undefined;
  const tagline = optionalText(payload.tagline);
  const summary = optionalText(payload.summary);
  const skills = optionalText(payload.skills);
  const experience = resumeRoles(payload.experience);
  const education = resumeEducation(payload.education);
  const publications = resumePublications(payload.publications);
  const volunteering = resumeRoles(payload.volunteering);
  if (!tagline || !summary || !skills || !experience || !education || !publications || !volunteering) {
    return undefined;
  }
  return {
    tagline,
    summary,
    pdfUrl: resumePdfUrl(payload.pdfUrl),
    skills,
    experience,
    education,
    publications,
    volunteering,
  };
}

function resumeGlobalUrl(): string {
  return new URL("/cms/api/globals/resume", siteOrigin).href;
}

function logFailure(detail: { readonly status?: number; readonly reason?: string }): void {
  console.error({ source: "resume-page", ...detail });
}

export async function loadResumePage(options?: LoadResumePageOptions): Promise<ResumePageContent> {
  const fetchImpl = options?.fetchImpl ?? globalThis.fetch;
  try {
    const response = await fetchImpl(resumeGlobalUrl(), {
      next: { revalidate: revalidateSeconds, tags: [resumePageTag] },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      await response.body?.cancel();
      logFailure({ status: response.status });
      return fallbackResumePage;
    }
    const payload: unknown = await response.json();
    const page = resumePageFromPayload(payload);
    if (!page) {
      logFailure({ reason: "unexpected-payload" });
      return fallbackResumePage;
    }
    return page;
  } catch (error) {
    logFailure({ reason: error instanceof Error ? error.name : "Error" });
    return fallbackResumePage;
  }
}

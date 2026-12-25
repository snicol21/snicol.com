import type { ProjectMotifId } from "@snicol/ui/components/media-frame";
import { siteRouteLabel } from "@snicol/ui/site-routes";

const clabsiPapers = [
  {
    title: "Assessing patient risk of central line-associated bacteremia via machine learning",
    href: "https://www.ncbi.nlm.nih.gov/pubmed/29661634",
  },
  {
    title:
      "Leveraging Internal Knowledge to Create a Central Line Associated Bloodstream Infection Surveillance and Reporting Tool",
    href: "https://www.ajicjournal.org/article/S0196-6553(13)00406-9/abstract",
  },
] as const;

export type WorkLink = {
  readonly title: string;
  readonly href: string;
};

export type WorkProject = {
  readonly slug: string;
  readonly title: string;
  readonly label: string;
  readonly summary: string;
  readonly did: string;
  readonly motif: ProjectMotifId;
  readonly builtWith?: readonly string[];
  readonly readMore?: readonly WorkLink[];
  readonly link?: WorkLink;
};

export const workProjects = [
  {
    slug: "automated-insights",
    title: "Automated Insights",
    label: "Mayo Clinic Platform, 2024 to now",
    summary: "A research app that turns plain-language requests into patient cohorts.",
    did: "I lead a team of three engineers building it. I own the front-end design, including real-time streaming responses and rich, interactive cohort views for researchers.",
    motif: "automated-insights",
  },
  {
    slug: "design-system",
    title: "Mayo Clinic Platform design system",
    label: "Mayo Clinic Platform, 2023 to 2024",
    summary: "A design system I built from the ground up, now used by almost every platform front end.",
    did: "It's a monorepo with a React component library on Material UI, design tokens in Style Dictionary, fonts, and an icon library. It's now backed by dedicated engineering and design teams.",
    motif: "design-system",
    builtWith: ["React", "Material UI", "Style Dictionary"],
  },
  {
    slug: "admin-console",
    title: "Admin Console",
    label: "Mayo Clinic Platform, 2023 to 2024",
    summary: "The core app for managing users, organizations, groups, applications, and access.",
    did: "I built it with flexible admin roles for client administrators. I also built the shared auth utilities on NextAuth and a custom access-control system backed by SpiceDB.",
    motif: "admin-console",
    builtWith: ["NextAuth", "SpiceDB"],
  },
  {
    slug: "clabsi",
    title: "Catching bloodstream infections sooner",
    label: "Health Catalyst, 2012 to 2015",
    summary: "Data work that helped hospitals find and prevent central line infections.",
    did: "I helped build an automated infection surveillance algorithm for Stanford Health Care that cut nurses' manual chart reviews by 90 to 95 percent. I worked with the data science team at Indiana University Health on a predictive model that helped reduce bloodstream infection rates by 30 percent.",
    motif: "clabsi",
    readMore: clabsiPapers,
  },
  {
    slug: "hcposh",
    title: "HCPosh",
    label: "Health Catalyst, 2016 to 2018",
    summary: "A PowerShell module that writes the documentation for you.",
    did: "I created HCPosh to generate data documentation and diagrams and to support source control for data marts.",
    motif: "hcposh",
    builtWith: ["PowerShell"],
  },
  {
    slug: "snicol-com",
    title: "This site",
    label: "snicol.com, 2026",
    summary: "Three small apps and one shared design system.",
    did: `${siteRouteLabel("home")}, ${siteRouteLabel("work")} and ${siteRouteLabel("design")} share @snicol/ui for their colors, type, motion and top bar, so a new site can take on the whole look by installing one package.`,
    motif: "snicol-com",
    link: { title: "Design catalog", href: "/design" },
  },
  {
    slug: "nicol-family-story",
    title: "The Nicol Family Story",
    label: "family.snicol.com",
    summary:
      "Interactive 28-slide family history presentation featuring an animated Golden-Hour Twilight Oak family tree and video, plus a 6-view morphing genealogy explorer covering 140 verified ancestors across 14 generations.",
    did: "An interactive 28-slide family history presentation with an animated Golden-Hour Twilight Oak family tree and video, and a 6-view morphing genealogy explorer covering 140 verified ancestors across 14 generations.",
    motif: "nicol-family-story",
    link: { title: "family.snicol.com", href: "https://family.snicol.com" },
  },
  {
    slug: "leisel-rose",
    title: "Leisel Rose",
    label: "leiselrose.com",
    summary: "A Gloss Noir nail art studio app and interactive Lookbook built for Leisel.",
    did: "I built it with Next.js, Payload CMS, Neon Postgres, and Vercel Blob. Clients sign in with passwordless SMS or email through Twilio and Resend, keep a nail history, and a private studio tracker lives at /studio.",
    motif: "leisel-rose",
    builtWith: ["Next.js", "Payload CMS", "Neon Postgres", "Vercel Blob", "Twilio", "Resend"],
    link: { title: "leiselrose.com", href: "https://leiselrose.com" },
  },
] as const satisfies readonly WorkProject[];

export function workProject(slug: string, projects: readonly WorkProject[] = workProjects) {
  const index = projects.findIndex((project) => project.slug === slug);
  if (index < 0) return null;
  const project = projects[index];
  if (!project) return null;
  return {
    project,
    previous: index > 0 ? projects[index - 1] : undefined,
    next: index < projects.length - 1 ? projects[index + 1] : undefined,
  };
}

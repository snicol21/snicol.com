import { cache } from "react";
import {
  loadPublishedPage,
  type CmsPage,
  type CtaBlock,
  type ImageBlock,
  type PagePhoto,
  type TextBlock,
} from "@snicol/content/pages";
import { siteOrigin } from "@snicol/ui/site-title";
import { homePortraits } from "./portraits";

export const aboutPageTag = "about-page";

export type AboutPhoto = {
  readonly src: string;
  readonly alt: string;
  readonly width: number;
  readonly height: number;
};

export type AboutLink = {
  readonly label: string;
  readonly href: string;
  readonly external: boolean;
};

export type AboutEntry = {
  readonly title: string;
  readonly organization: string;
  readonly meta: string;
  readonly body: string;
};

export type AboutPageContent = {
  readonly title: string;
  readonly subtitle: string;
  readonly metaDescription: string;
  readonly leadPhoto: AboutPhoto;
  readonly sidebarPhoto: AboutPhoto;
  readonly aside: string;
  readonly intro: string;
  readonly photos: readonly [AboutPhoto, AboutPhoto];
  readonly links: readonly AboutLink[];
  readonly role: {
    readonly heading: string;
    readonly organization: string;
    readonly meta: string;
    readonly bullets: readonly string[];
  };
  readonly education: readonly string[];
  readonly volunteering: readonly AboutEntry[];
  readonly sections: CmsPage["sections"];
};

const fallbackIntro =
  "I've spent more than a decade building software in healthcare, from data architecture to full-stack web apps. I like finding simple answers to complex problems, and letting the computer do the work it should. I build design systems and front-end platforms at Mayo Clinic Platform. Off the clock, I'm a softball dad, a ballet chauffeur, and my son's biggest fan on the soccer sideline. I still play indoor soccer too. I'm quick, just older and a little short on wind.";

export const fallbackAboutPage: AboutPageContent = {
  title: "About",
  subtitle: "Spencer Nicol is a software engineer with an eye for design and a passion for automation.",
  metaDescription:
    "Spencer Nicol is a software engineer in Salt Lake City with more than a decade in healthcare software. Contact details, education, and volunteering.",
  leadPhoto: homePortraits.family,
  sidebarPhoto: homePortraits.couple,
  aside: "From Salt Lake City.",
  intro: fallbackIntro,
  photos: [homePortraits.fishing, homePortraits.stadium],
  links: [
    { label: "See my resume", href: "/resume", external: false },
    { label: "What I'm building", href: "/now", external: false },
    { label: "See my work", href: "/portfolio", external: false },
  ],
  role: {
    heading: "Principal Platform Engineer",
    organization: "Mayo Clinic Platform",
    meta: "Sep 2024 to present · Remote",
    bullets: [
      "Lead a team of three engineers building Automated Insights, a research app that turns plain-language requests into patient cohorts.",
      "Own the front-end design, including real-time streaming responses and rich, interactive cohort views for researchers.",
      "Keep growing the Admin Console and SMART on FHIR integration work started in the previous role.",
    ],
  },
  education: [
    "Full-Stack Web Development, DevMountain, 2017",
    "Bachelor's degree in Finance, University of Utah, 2009 to 2011",
  ],
  volunteering: [
    {
      title: "Ward Executive Secretary",
      organization: "The Church of Jesus Christ of Latter-day Saints",
      meta: "Jul 2019 to Feb 2023 · West Jordan, Utah",
      body: "Managed ward leaders' calendars with Calendly and started a booking site so members could schedule their own appointments.",
    },
    {
      title: "Missionary",
      organization: "The Church of Jesus Christ of Latter-day Saints",
      meta: "May 2004 to May 2006 · Hartford, Connecticut",
      body: "Led a team of 12 missionaries for 13 months and learned to speak Spanish fluently.",
    },
  ],
  sections: [
    {
      kind: "text",
      heading: "Principal Platform Engineer",
      aside: null,
      subtitle: "Mayo Clinic Platform",
      meta: "Sep 2024 to present · Remote",
      paragraphs: [],
      bullets: [
        "Lead a team of three engineers building Automated Insights, a research app that turns plain-language requests into patient cohorts.",
        "Own the front-end design, including real-time streaming responses and rich, interactive cohort views for researchers.",
        "Keep growing the Admin Console and SMART on FHIR integration work started in the previous role.",
      ],
      entries: [],
    },
    {
      kind: "text",
      heading: "Education",
      aside: null,
      subtitle: null,
      meta: null,
      paragraphs: [
        "Full-Stack Web Development, DevMountain, 2017",
        "Bachelor's degree in Finance, University of Utah, 2009 to 2011",
      ],
      bullets: [],
      entries: [],
    },
    {
      kind: "text",
      heading: "Volunteering",
      aside: null,
      subtitle: null,
      meta: null,
      paragraphs: [],
      bullets: [],
      entries: [
        {
          title: "Ward Executive Secretary",
          organization: "The Church of Jesus Christ of Latter-day Saints",
          meta: "Jul 2019 to Feb 2023 · West Jordan, Utah",
          body: "Managed ward leaders' calendars with Calendly and started a booking site so members could schedule their own appointments.",
        },
        {
          title: "Missionary",
          organization: "The Church of Jesus Christ of Latter-day Saints",
          meta: "May 2004 to May 2006 · Hartford, Connecticut",
          body: "Led a team of 12 missionaries for 13 months and learned to speak Spanish fluently.",
        },
      ],
    },
  ],
};

function isPortraitKey(value: string): value is keyof typeof homePortraits {
  return value in homePortraits;
}

export function resolveAboutPhoto(photo: PagePhoto | null, fallback: AboutPhoto): AboutPhoto | undefined {
  if (!photo) return fallback;
  if (photo.portrait && isPortraitKey(photo.portrait)) {
    const portrait = homePortraits[photo.portrait];
    return {
      src: portrait.src,
      alt: photo.alt ?? portrait.alt,
      width: portrait.width,
      height: portrait.height,
    };
  }
  if (photo.media) {
    return {
      src: photo.media.url,
      alt: photo.alt ?? (photo.media.alt || fallback.alt),
      width: photo.media.width,
      height: photo.media.height,
    };
  }
  return undefined;
}

function textBlocks(page: CmsPage): TextBlock[] {
  return page.sections.filter((section): section is TextBlock => section.kind === "text");
}

function imageBlocks(page: CmsPage): ImageBlock[] {
  return page.sections.filter((section): section is ImageBlock => section.kind === "image");
}

function ctaBlocks(page: CmsPage): CtaBlock[] {
  return page.sections.filter((section): section is CtaBlock => section.kind === "cta");
}

export function aboutPageFromCms(page: CmsPage): AboutPageContent | undefined {
  if (page.slug !== "about") return undefined;
  const leadPhoto = resolveAboutPhoto(page.leadPhoto, fallbackAboutPage.leadPhoto);
  const sidebarPhoto = resolveAboutPhoto(page.sidebarPhoto, fallbackAboutPage.sidebarPhoto);
  if (!leadPhoto || !sidebarPhoto) return undefined;

  const introBlock = textBlocks(page).find((block) => !block.heading && block.paragraphs.length > 0);
  const intro = introBlock?.paragraphs[0];
  const aside = introBlock?.aside;
  if (!intro || !aside) return undefined;

  const imageBlock = imageBlocks(page)[0];
  if (!imageBlock || imageBlock.images.length < 2) return undefined;
  const firstPhoto = resolveAboutPhoto(imageBlock.images[0] ?? null, fallbackAboutPage.photos[0]);
  const secondPhoto = resolveAboutPhoto(imageBlock.images[1] ?? null, fallbackAboutPage.photos[1]);
  if (!firstPhoto || !secondPhoto) return undefined;

  const cta = ctaBlocks(page)[0];
  if (!cta || cta.links.length === 0) return undefined;

  const roleBlock = textBlocks(page).find((block) => block.heading && block.bullets.length > 0);
  if (!roleBlock?.heading || !roleBlock.subtitle || !roleBlock.meta || roleBlock.bullets.length === 0) {
    return undefined;
  }

  const educationBlock = textBlocks(page).find(
    (block) => block.heading === "Education" || (block.heading && block.paragraphs.length > 0 && block.bullets.length === 0 && block.entries.length === 0),
  );
  if (!educationBlock || educationBlock.paragraphs.length === 0) return undefined;

  const volunteeringBlock = textBlocks(page).find((block) => block.entries.length > 0);
  if (!volunteeringBlock) return undefined;
  const volunteering: AboutEntry[] = [];
  for (const entry of volunteeringBlock.entries) {
    if (!entry.meta || !entry.body) return undefined;
    volunteering.push({
      title: entry.title,
      organization: entry.organization,
      meta: entry.meta,
      body: entry.body,
    });
  }
  if (volunteering.length === 0) return undefined;

  return {
    title: page.title,
    subtitle: page.subtitle ?? fallbackAboutPage.subtitle,
    metaDescription: page.metaDescription ?? fallbackAboutPage.metaDescription,
    leadPhoto,
    sidebarPhoto,
    aside,
    intro,
    photos: [firstPhoto, secondPhoto],
    links: cta.links,
    role: {
      heading: roleBlock.heading,
      organization: roleBlock.subtitle,
      meta: roleBlock.meta,
      bullets: roleBlock.bullets,
    },
    education: educationBlock.paragraphs,
    volunteering,
    sections: page.sections,
  };
}

type LoadAboutPageOptions = {
  readonly fetchImpl?: typeof fetch;
};

export async function loadAboutPage(options?: LoadAboutPageOptions): Promise<AboutPageContent> {
  const page = await loadPublishedPage({
    slug: "about",
    origin: siteOrigin,
    tag: aboutPageTag,
    fetchImpl: options?.fetchImpl,
  });
  if (!page) return fallbackAboutPage;
  return aboutPageFromCms(page) ?? fallbackAboutPage;
}

export const publishedAboutPage = cache(async (): Promise<AboutPageContent> => loadAboutPage());

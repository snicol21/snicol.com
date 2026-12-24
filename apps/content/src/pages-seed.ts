export const aboutPageSeed = {
  slug: "about",
  title: "About",
  subtitle: "Spencer Nicol is a software engineer with an eye for design and a passion for automation.",
  metaDescription:
    "Spencer Nicol is a software engineer in Salt Lake City with more than a decade in healthcare software. Contact details, education, and volunteering.",
  leadPhoto: { portrait: "family" },
  sidebarPhoto: { portrait: "couple" },
  sections: [
    {
      blockType: "text",
      aside: "From Salt Lake City.",
      paragraphs: [
        "I've spent more than a decade building software in healthcare, from data architecture to full-stack web apps. I like finding simple answers to complex problems, and letting the computer do the work it should. I build design systems and front-end platforms at Mayo Clinic Platform. Off the clock, I'm a softball dad, a ballet chauffeur, and my son's biggest fan on the soccer sideline. I still play indoor soccer too. I'm quick, just older and a little short on wind.",
      ],
    },
    {
      blockType: "image",
      images: [
        { portrait: "fishing", framed: false },
        { portrait: "stadium", framed: false },
      ],
    },
    {
      blockType: "cta",
      links: [
        { label: "See my resume", href: "/resume", external: false },
        { label: "What I'm building", href: "/now", external: false },
        { label: "See my work", href: "/portfolio", external: false },
      ],
    },
    {
      blockType: "text",
      heading: "Principal Platform Engineer",
      subtitle: "Mayo Clinic Platform",
      meta: "Sep 2024 to present · Remote",
      bullets: [
        "Lead a team of three engineers building Automated Insights, a research app that turns plain-language requests into patient cohorts.",
        "Own the front-end design, including real-time streaming responses and rich, interactive cohort views for researchers.",
        "Keep growing the Admin Console and SMART on FHIR integration work started in the previous role.",
      ],
    },
    {
      blockType: "text",
      heading: "Education",
      paragraphs: [
        "Full-Stack Web Development, DevMountain, 2017",
        "Bachelor's degree in Finance, University of Utah, 2009 to 2011",
      ],
    },
    {
      blockType: "text",
      heading: "Volunteering",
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
} as const;

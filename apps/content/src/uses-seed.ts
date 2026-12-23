export const usesSeed = {
  lede: "The software, stack, and workflow I use to build snicol.com.",
  updatedAtLabel: "Last updated December 23, 2026.",
  groups: [
    {
      title: "Software & Stack",
      items: [
        {
          name: "Next.js",
          description: "App Router for Home, Portfolio, Design, and Content.",
          href: "https://nextjs.org",
        },
        {
          name: "TypeScript",
          description: "Typed across the apps and packages in this repo.",
          href: "https://www.typescriptlang.org",
        },
        {
          name: "pnpm",
          description: "Workspace package manager for snicol.com.",
          href: "https://pnpm.io",
        },
        {
          name: "Payload CMS",
          description: "Blog, notes, journal, Today I Learned, Now, and Uses.",
          href: "https://payloadcms.com",
        },
        {
          name: "Neon Postgres",
          description: "Database for Payload CMS.",
          href: "https://neon.tech",
        },
        {
          name: "Vercel",
          description: "Hosting for the site.",
          href: "https://vercel.com",
        },
        {
          name: "@snicol/ui",
          description: "Shared design system for Home, Portfolio, and Design.",
          href: "/design",
        },
      ],
    },
    {
      title: "Workflow",
      items: [
        {
          name: "GitHub",
          description: "Source, pull requests, and CI.",
          href: "https://github.com/snicol21/snicol.com",
        },
        {
          name: "snicol CLI",
          description: "Terminal command for posts, notes, journal, Now, and Today I Learned.",
          href: "/cli",
        },
      ],
    },
  ],
} as const;

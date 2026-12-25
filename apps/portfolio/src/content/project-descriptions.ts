import { workProjects } from "./projects";

export const projectDescriptions = {
  "automated-insights":
    "A Mayo Clinic Platform research app that turns plain-language requests into patient cohorts. Spencer leads three engineers and owns the front-end design.",
  "design-system":
    "A design system Spencer built from the ground up on React, Material UI, and Style Dictionary. Almost every Mayo Clinic Platform front end now uses it.",
  "admin-console":
    "The Mayo Clinic Platform app for managing users, organizations, groups, applications, and access, with auth on NextAuth and access control on SpiceDB.",
  clabsi:
    "Health Catalyst work on central line infections. An algorithm cut manual chart reviews 90 to 95 percent, and a model helped cut infection rates 30 percent.",
  hcposh:
    "HCPosh is a PowerShell module Spencer created at Health Catalyst. It generates data documentation and diagrams and supports source control for data marts.",
  "snicol-com":
    "How snicol.com is built. Home, Portfolio and Design are three small apps that share @snicol/ui for their colors, type, motion and top bar.",
  "nicol-family-story":
    "Interactive 28-slide family history presentation featuring an animated Golden-Hour Twilight Oak family tree and video, plus a 6-view morphing genealogy explorer covering 140 verified ancestors across 14 generations.",
  "leisel-rose":
    "A Gloss Noir nail art studio app and Lookbook for Leisel, with passwordless SMS and email login, client nail history, and a private studio tracker.",
} as const satisfies Record<(typeof workProjects)[number]["slug"], string>;

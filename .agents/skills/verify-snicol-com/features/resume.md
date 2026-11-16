# Resume

The resume page lists Spencer Nicol's experience and links to a PDF of the same content.

## Sub-features

- The `Resume` section label, the `Spencer Nicol` heading, and the contact line.
- Real links for email, LinkedIn, GitHub, and the two publication URLs.
- The `Download PDF` link to `/resume.pdf`.
- Summary, experience, education, skills, publications, and volunteering.

## How to get to it (user POV)

Open `/resume` through the proxy. The shared bar still shows Home, Work, and Design.

## Driving it with Playwright

Open `/resume` through the proxy at 1280 and 375, in light and dark. At 1280 the Download PDF control sits at the top right of the resume header. At 375 it is full width under the contact line. `/resume.pdf` is a static PDF of one or two US Letter pages.

## Gotchas

The page does not add a nav item. The shell, navigation, and download button are hidden in print. The PDF is generated from the built page with `pnpm resume:pdf` and committed at `apps/home/public/resume.pdf`.

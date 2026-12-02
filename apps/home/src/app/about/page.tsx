import { PageHeaderMark } from "@snicol/ui/components/page-marks";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { pageIcons } from "@snicol/ui/site-icons";
import { crumbTrail, pageHeaderLabel, routeCrumb, siteContacts } from "@snicol/ui/site-routes";
import { Card } from "@snicol/ui/components/ui/card";
import { FramedPhoto } from "@/components/framed-photo";
import { homePortraits } from "@/content/portraits";
import { siteMetadata } from "@/site-metadata";

export const metadata = {
  ...siteMetadata.sitePageMetadata("About", {
    description:
      "Spencer Nicol is a software engineer in Salt Lake City with more than a decade in healthcare software. Contact details, education, and volunteering.",
    path: "/about",
  }),
  icons: pageIcons("about"),
};

function AboutPlaceholder({
  title,
  note,
}: {
  /** TODO(spencer): replace this placeholder with the real content. */
  title: string;
  note: string;
}) {
  return (
    <aside className="about-placeholder" data-placeholder="contact" data-todo="spencer">
      <p className="section-label">TODO(spencer)</p>
      <p className="about-placeholder-title">{title}</p>
      <p>{note}</p>
    </aside>
  );
}

const education = [
  "Full-Stack Web Development, DevMountain, 2017",
  "Bachelor's degree in Finance, University of Utah, 2009 to 2011",
] as const;

const pageLinks = [
  { label: "See my resume", href: "/resume" },
  { label: "What I'm building", href: "/now" },
  { label: "See my work", href: "/portfolio" },
] as const;

const currentRoleBullets = [
  "Lead a team of three engineers building Automated Insights, a research app that turns plain-language requests into patient cohorts.",
  "Own the front-end design, including real-time streaming responses and rich, interactive cohort views for researchers.",
  "Keep growing the Admin Console and SMART on FHIR integration work started in the previous role.",
] as const;

const volunteering = [
  {
    title: "Ward Executive Secretary",
    company: "The Church of Jesus Christ of Latter-day Saints",
    meta: "Jul 2019 to Feb 2023 · West Jordan, Utah",
    body: "Managed ward leaders' calendars with Calendly and started a booking site so members could schedule their own appointments.",
  },
  {
    title: "Missionary",
    company: "The Church of Jesus Christ of Latter-day Saints",
    meta: "May 2004 to May 2006 · Hartford, Connecticut",
    body: "Led a team of 12 missionaries for 13 months and learned to speak Spanish fluently.",
  },
] as const;

function showSpencerPlaceholders() {
  return process.env.VERCEL_ENV !== "production";
}

export default function AboutPage() {
  const showPlaceholders = showSpencerPlaceholders();

  return (
    <main className="resume about-page">
      <SitePageHeader
        className="resume-header"
        breadcrumb={crumbTrail(routeCrumb("/about", "current"))}
        label={pageHeaderLabel("/about")}
        leading={<PageHeaderMark path="/about" />}
        subtitle={
          <p className="lede">
            Spencer Nicol is a software engineer with an eye for design and a passion for automation.
          </p>
        }
        title="About"
      />
      <FramedPhoto
        framed
        className="about-lead"
        photo={homePortraits.family}
        priority
        sizes="(min-width: 70rem) 67rem, calc(100vw - 3rem)"
      />
      <div className="resume-layout">
        <aside className="resume-sidebar">
          <Card className="now-card">
            <h2>Contact</h2>
            <ul className="resume-contacts">
              {siteContacts.map((contact) => (
                <li key={contact.id}>
                  <a className="snicol-link" href={contact.href}>
                    {contact.label}
                  </a>
                </li>
              ))}
            </ul>
            {/* TODO(spencer): the contact method Spencer wants people to use. Hidden when VERCEL_ENV is production. */}
            {showPlaceholders ? (
              <AboutPlaceholder
                note="Name the contact method Spencer wants people to use. Email, LinkedIn, and GitHub are already public on the resume."
                title="Preferred contact"
              />
            ) : null}
          </Card>
          <FramedPhoto
            photo={homePortraits.couple}
            sizes="(min-width: 64rem) 18rem, calc(100vw - 3rem)"
          />
        </aside>

        <div className="resume-main">
          <div className="now-hero">
            <aside className="font-hand home-aside">From Salt Lake City.</aside>
            <p>
              I&apos;ve spent more than a decade building software in healthcare, from
              data architecture to full-stack web apps. I like finding simple answers
              to complex problems, and letting the computer do the work it should. I
              build design systems and front-end platforms at Mayo Clinic Platform.
              Off the clock, I&apos;m a softball dad, a ballet chauffeur, and my son&apos;s
              biggest fan on the soccer sideline. I still play indoor soccer too.
              I&apos;m quick, just older and a little short on wind.
            </p>
            <div className="about-photos">
              <FramedPhoto
                photo={homePortraits.fishing}
                sizes="(min-width: 40rem) 24rem, calc(100vw - 3rem)"
              />
              <FramedPhoto
                photo={homePortraits.stadium}
                sizes="(min-width: 40rem) 24rem, calc(100vw - 3rem)"
              />
            </div>
            <p className="resume-contacts">
              {pageLinks.map((link, index) => (
                <span key={link.href}>
                  {index > 0 ? " · " : null}
                  <a className="snicol-link" href={link.href}>
                    {link.label}
                  </a>
                </span>
              ))}
            </p>
          </div>

          <div className="now-list">
            <Card className="now-card">
              <h2>Principal Platform Engineer</h2>
              <p>Mayo Clinic Platform</p>
              <p className="resume-meta">Sep 2024 to present · Remote</p>
              <ul>
                {currentRoleBullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            </Card>

            <Card className="now-card">
              <h2>Education</h2>
              {education.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </Card>

            <Card className="now-card">
              <h2>Volunteering</h2>
              {volunteering.map((role) => (
                <div className="resume-role-block" key={role.title}>
                  <h3 className="resume-role">
                    <span className="resume-role-title">{role.title}</span>, {role.company}
                  </h3>
                  <p className="resume-meta">{role.meta}</p>
                  <p>{role.body}</p>
                </div>
              ))}
            </Card>
          </div>
        </div>
      </div>
    </main>
  );
}

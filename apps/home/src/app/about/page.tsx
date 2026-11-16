import type { Metadata } from "next";
import { Card } from "@snicol/ui/components/ui/card";

export const metadata: Metadata = {
  title: "About | Spencer Nicol",
  description:
    "Spencer Nicol is a software engineer in Salt Lake City and Principal Platform Engineer at Mayo Clinic Platform.",
};

type AboutPlaceholderKind = "photo" | "intro" | "contact";

function AboutPlaceholder({
  todo,
  title,
  note,
}: {
  /** TODO(spencer): replace this placeholder with the real content. */
  todo: AboutPlaceholderKind;
  title: string;
  note: string;
}) {
  return (
    <aside
      className={todo === "photo" ? "about-placeholder about-placeholder-photo" : "about-placeholder"}
      data-placeholder={todo}
      data-todo="spencer"
    >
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

const contacts = [
  { label: "spencer.nicol@gmail.com", href: "mailto:spencer.nicol@gmail.com" },
  { label: "linkedin.com/in/snicol21", href: "https://www.linkedin.com/in/snicol21" },
  { label: "github.com/snicol21", href: "https://github.com/snicol21" },
] as const;

const pageLinks = [
  { label: "See my resume", href: "/resume" },
  { label: "What I'm building", href: "/now" },
  { label: "See my work", href: "/work" },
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
      <div className="resume-column">
        <header className="now-hero">
          <p className="section-label">About</p>
          <h1>Spencer Nicol</h1>
          <p className="lede">
            Software engineer with an eye for design and a passion for automation.
          </p>
          <aside className="font-hand home-aside">From Salt Lake City.</aside>
          <p>
            I&apos;ve spent more than a decade building software in healthcare, from
            data architecture to full-stack web apps. I like finding simple answers
            to complex problems, and letting the computer do the work it should.
          </p>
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
          {/* TODO(spencer): a personal intro line, in Spencer's voice. Hidden when VERCEL_ENV is production. */}
          {showPlaceholders ? (
            <AboutPlaceholder
              note="Add one personal line in Spencer's voice. The text above is the professional bio already on Home and the resume."
              title="Personal intro"
              todo="intro"
            />
          ) : null}
          {/* TODO(spencer): a photo. The site has no portrait. Hidden when VERCEL_ENV is production. */}
          {showPlaceholders ? (
            <AboutPlaceholder
              note="Add a photo of Spencer. The site has drawings and project motifs, and no portrait."
              title="Photo"
              todo="photo"
            />
          ) : null}
        </header>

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

          <Card className="now-card">
            <h2>Contact</h2>
            <p className="resume-contacts">
              {contacts.map((contact, index) => (
                <span key={contact.href}>
                  {index > 0 ? " · " : null}
                  <a className="snicol-link" href={contact.href}>
                    {contact.label}
                  </a>
                </span>
              ))}
            </p>
            {/* TODO(spencer): the contact method Spencer wants people to use. Hidden when VERCEL_ENV is production. */}
            {showPlaceholders ? (
              <AboutPlaceholder
                note="Name the contact method Spencer wants people to use. Email, LinkedIn, and GitHub are already public on the resume."
                title="Preferred contact"
                todo="contact"
              />
            ) : null}
          </Card>
        </div>
      </div>
    </main>
  );
}

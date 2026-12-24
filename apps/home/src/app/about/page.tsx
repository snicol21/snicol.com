import { PageHeaderMark } from "@snicol/ui/components/page-marks";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { pageIcons } from "@snicol/ui/site-icons";
import { crumbTrail, pageHeaderLabel, routeCrumb, siteContacts } from "@snicol/ui/site-routes";
import { Card } from "@snicol/ui/components/ui/card";
import { FramedPhoto } from "@/components/framed-photo";
import { PageBlocks } from "@/components/page-blocks";
import { publishedAboutPage, type AboutPageContent } from "@/content/about-page";
import { siteMetadata } from "@/site-metadata";

export const revalidate = 600;

export async function generateMetadata() {
  const page = await publishedAboutPage();
  return {
    ...siteMetadata.sitePageMetadata("About", {
      description: page.metaDescription,
      path: "/about",
    }),
    icons: pageIcons("about"),
  };
}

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

function showSpencerPlaceholders() {
  return process.env.VERCEL_ENV !== "production";
}

export function AboutView({ page }: { readonly page: AboutPageContent }) {
  const showPlaceholders = showSpencerPlaceholders();
  const cardBlocks = page.sections.filter((section) => section.kind === "text" && Boolean(section.heading));

  return (
    <main className="resume about-page">
      <SitePageHeader
        className="resume-header"
        breadcrumb={crumbTrail(routeCrumb("/about", "current"))}
        label={pageHeaderLabel("/about")}
        leading={<PageHeaderMark path="/about" />}
        subtitle={<p className="lede">{page.subtitle}</p>}
        title={page.title}
      />
      <FramedPhoto
        framed
        className="about-lead"
        photo={page.leadPhoto}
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
          <FramedPhoto photo={page.sidebarPhoto} sizes="(min-width: 64rem) 18rem, calc(100vw - 3rem)" />
        </aside>

        <div className="resume-main">
          <div className="now-hero">
            <aside className="font-hand home-aside">{page.aside}</aside>
            <p>{page.intro}</p>
            <div className="about-photos">
              <FramedPhoto photo={page.photos[0]} sizes="(min-width: 40rem) 24rem, calc(100vw - 3rem)" />
              <FramedPhoto photo={page.photos[1]} sizes="(min-width: 40rem) 24rem, calc(100vw - 3rem)" />
            </div>
            <p className="resume-contacts">
              {page.links.map((link, index) => (
                <span key={link.href}>
                  {index > 0 ? " · " : null}
                  <a
                    className="snicol-link"
                    href={link.href}
                    {...(link.external ? { rel: "noreferrer", target: "_blank" } : {})}
                  >
                    {link.label}
                  </a>
                </span>
              ))}
            </p>
          </div>

          <div className="now-list">
            {cardBlocks.length > 0 ? (
              <PageBlocks blocks={cardBlocks} />
            ) : (
              <>
                <Card className="now-card">
                  <h2>{page.role.heading}</h2>
                  <p>{page.role.organization}</p>
                  <p className="resume-meta">{page.role.meta}</p>
                  <ul>
                    {page.role.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                </Card>

                <Card className="now-card">
                  <h2>Education</h2>
                  {page.education.map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                </Card>

                <Card className="now-card">
                  <h2>Volunteering</h2>
                  {page.volunteering.map((role) => (
                    <div className="resume-role-block" key={role.title}>
                      <h3 className="resume-role">
                        <span className="resume-role-title">{role.title}</span>, {role.organization}
                      </h3>
                      <p className="resume-meta">{role.meta}</p>
                      <p>{role.body}</p>
                    </div>
                  ))}
                </Card>
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

export default async function AboutPage() {
  const page = await publishedAboutPage();
  return <AboutView page={page} />;
}

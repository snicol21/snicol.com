import { SiteShell } from "@snicol/ui/components/site-shell";

export default function ShellSpecimenPage() {
  return (
    <SiteShell activeSection="design">
      <main className="frame">
        <div className="frame-inner">
          <section className="hero" aria-labelledby="shell-title">
            <h1 id="shell-title">Site shell specimen</h1>
            <p>
              A shared instrument bar keeps navigation and display preferences in one stable place.
              Resize the window or change the display preference to inspect the responsive states.
            </p>
          </section>
        </div>
      </main>
    </SiteShell>
  );
}

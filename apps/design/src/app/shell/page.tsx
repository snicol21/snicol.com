import { SiteShell } from "@snicol/ui/components/site-shell";

export default function ShellSpecimenPage() {
  return (
    <SiteShell activeSection="design">
      <main className="frame">
        <div className="frame-inner">
          <section className="hero" aria-labelledby="shell-title">
            <h1 id="shell-title">Site shell specimen</h1>
            <p>
              This page renders the shared `SiteShell` from @snicol/ui in isolation, ahead of Home,
              Work, and Design adopting it. Resize the window or change the display preference to
              verify the instrument bar on its own.
            </p>
          </section>
        </div>
      </main>
    </SiteShell>
  );
}

/* These anchors are full-page loads onto routes Payload does not own. */
/* eslint-disable @next/next/no-html-link-for-pages */

export function CmsIntro() {
  return (
    <p className="snicol-cms-intro">
      Write and edit blog posts here. Published posts appear on <a href="/blog">the Blog</a>.
    </p>
  );
}

/* These anchors are full-page loads onto routes Payload does not own. */
/* eslint-disable @next/next/no-html-link-for-pages */

export function CmsLoginFallback() {
  return (
    <div className="snicol-cms-login-fallback">
      <p>{"You're signed in, but the CMS couldn't load your account."}</p>
      <p className="snicol-cms-login-links">
        <a href="/cms">Try again</a>
        <a href="/">Back to snicol.com</a>
      </p>
    </div>
  );
}

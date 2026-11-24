import { siteOrigin } from "@snicol/ui/site-title";

/** The site bar already shows the wordmark. Payload's login slot stays empty. */
export function CmsLogo() {
  return null;
}

export function CmsIcon() {
  return (
    // The admin header slot is an img, and the content app does not serve this file.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="snicol-cms-icon"
      src={`${siteOrigin}/favicon.svg`}
      width={18}
      height={18}
      alt="CMS dashboard"
    />
  );
}
